// jewl-cd: the small Linux program Jewl uses to talk to a CD drive (Electron can't do that itself).
// Jewl keeps one copy running. It reports the drive and disc, and reads raw audio when asked.
//
// Commands on stdin (one per line):      Replies on stdout (a line, sometimes followed by raw bytes):
//   r <seq> <lba> <sectors>                D <seq> <bytes>\n<16-bit stereo 44.1 kHz PCM>   or   E <seq>
//   e                (eject)               X <0|1>
//   (nothing)                              S <json>   whenever the drive or disc changes
// It exits by itself when Jewl closes stdin.
//
// Testing without a drive: `jewl-cd --fake <folder>`. The folder's `drive` file means "a drive is connected";
// `disc` lists the tracks (`<start lba> <1 = audio, 0 = data>` per line, then `<lead-out lba>`), `disc.pcm` is the audio.
#include <errno.h>
#include <fcntl.h>
#include <limits.h>
#include <poll.h>
#include <scsi/sg.h>
#include <stdio.h>
#include <stdlib.h>
#include <string.h>
#include <sys/ioctl.h>
#include <time.h>
#include <unistd.h>
#include <linux/cdrom.h>

#define SECTOR 2352
#define MAX_READ 75
#define CHECK_MS 1500
#define MAX_DRIVES 8

typedef struct { int n, lba, audio; } Track;
typedef struct {
  char dev[32];
  int state; // 0 = no drive, 1 = drive without a disc, 2 = disc still being read, 3 = disc ready
  int tracks, leadout;
  Track t[100];
} Disc;

static const char *fake = NULL;
static Disc cur;
static int have_cur = 0;
static int read_fd = -1;
static unsigned char pcm[SECTOR * MAX_READ];
static unsigned char cdtext[8192];

static void die_if(int bad) { if (bad) exit(0); }
static void put(const void *p, size_t n) {
  const char *c = p;
  while (n) {
    ssize_t w = write(1, c, n);
    if (w < 0 && errno == EINTR) continue;
    die_if(w <= 0);
    c += w; n -= (size_t)w;
  }
}
static long now_ms(void) { struct timespec t; clock_gettime(CLOCK_MONOTONIC, &t); return t.tv_sec * 1000L + t.tv_nsec / 1000000L; }
static void close_reader(void) { if (read_fd >= 0) close(read_fd); read_fd = -1; }

// ---------- raw SCSI commands (CD-Text, and eject when another program has the drive open) ----------
static int scsi(int fd, unsigned char *cmd, int cmdlen, void *buf, int len, int timeout) {
  sg_io_hdr_t h; unsigned char sense[32];
  memset(&h, 0, sizeof h);
  h.interface_id = 'S'; h.cmdp = cmd; h.cmd_len = (unsigned char)cmdlen;
  h.dxfer_direction = len ? SG_DXFER_FROM_DEV : SG_DXFER_NONE;
  h.dxferp = buf; h.dxfer_len = (unsigned)len; h.sbp = sense; h.mx_sb_len = sizeof sense; h.timeout = (unsigned)timeout;
  if (ioctl(fd, SG_IO, &h) < 0 || (h.info & SG_INFO_OK_MASK) != SG_INFO_OK) return -1;
  return len - h.resid;
}
static int read_cdtext(const char *dev) {
  int fd = open(dev, O_RDONLY | O_NONBLOCK);
  if (fd < 0) return 0;
  memset(cdtext, 0, sizeof cdtext);
  unsigned char cmd[10] = { 0x43, 0, 5, 0, 0, 0, 0, sizeof cdtext >> 8, sizeof cdtext & 255, 0 };
  int got = scsi(fd, cmd, 10, cdtext, sizeof cdtext, 8000);
  close(fd);
  if (got < 4) return 0;
  int len = (cdtext[0] << 8 | cdtext[1]) + 2;
  return len > got ? got : len;
}

// ---------- looking at the drive ----------
static int fake_file(const char *name, char *out, size_t n) { snprintf(out, n, "%s/%s", fake, name); return access(out, F_OK) == 0; }

static void look_fake(Disc *d) {
  char p[1024], line[128];
  if (!fake_file("drive", p, sizeof p)) return;
  d->state = 1;
  strcpy(d->dev, "fake");
  if (!fake_file("disc", p, sizeof p)) return;
  FILE *f = fopen(p, "r");
  if (!f) return;
  while (fgets(line, sizeof line, f) && d->tracks < 99) {
    int lba, audio;
    if (sscanf(line, "%d %d", &lba, &audio) == 2) { d->t[d->tracks] = (Track){ d->tracks + 1, lba, audio }; d->tracks++; }
    else d->leadout = atoi(line);
  }
  fclose(f);
  d->state = 3;
}

static void look_drive(const char *dev, Disc *d) {
  int fd = open(dev, O_RDONLY | O_NONBLOCK);
  if (fd < 0) return;
  int st = ioctl(fd, CDROM_DRIVE_STATUS, CDSL_CURRENT);
  if (st < 0 && errno != ENOSYS) { close(fd); return; } // unplugged
  snprintf(d->dev, sizeof d->dev, "%s", dev);
  d->state = 1;
  if (st == CDS_NO_DISC || st == CDS_TRAY_OPEN) { close(fd); return; }
  if (st == CDS_DRIVE_NOT_READY) { d->state = 2; close(fd); return; }
  // Same disc as last time: don't bother the drive with reading its contents again.
  if (have_cur && cur.state == 3 && !strcmp(cur.dev, dev) && ioctl(fd, CDROM_MEDIA_CHANGED, CDSL_CURRENT) == 0) { *d = cur; close(fd); return; }
  struct cdrom_tochdr h;
  if (ioctl(fd, CDROMREADTOCHDR, &h) == 0) {
    for (int i = h.cdth_trk0; i <= h.cdth_trk1 + 1 && d->tracks < 99; i++) {
      struct cdrom_tocentry e;
      memset(&e, 0, sizeof e);
      int last = i > h.cdth_trk1;
      e.cdte_track = last ? CDROM_LEADOUT : (unsigned char)i;
      e.cdte_format = CDROM_LBA;
      if (ioctl(fd, CDROMREADTOCENTRY, &e) < 0) { d->tracks = 0; break; }
      if (last) d->leadout = e.cdte_addr.lba;
      else d->t[d->tracks++] = (Track){ i, e.cdte_addr.lba, !(e.cdte_ctrl & CDROM_DATA_TRACK) };
    }
    if (d->tracks) d->state = 3;
  }
  close(fd);
}

static void look(void) {
  Disc best; memset(&best, 0, sizeof best);
  if (fake) look_fake(&best);
  else for (int i = 0; i < MAX_DRIVES; i++) {
    char dev[32]; snprintf(dev, sizeof dev, "/dev/sr%d", i);
    if (access(dev, F_OK)) continue;
    Disc d; memset(&d, 0, sizeof d);
    look_drive(dev, &d);
    if (d.state > best.state) best = d;
  }
  if (have_cur && !memcmp(&best, &cur, sizeof cur)) return;
  close_reader();
  cur = best; have_cur = 1;

  static char out[32768];
  int n = snprintf(out, sizeof out, "S {\"state\":%d,\"drive\":\"%s\",\"leadout\":%d,\"tracks\":[", cur.state, cur.dev, cur.leadout);
  for (int i = 0; i < cur.tracks; i++)
    n += snprintf(out + n, sizeof out - n, "%s{\"n\":%d,\"lba\":%d,\"audio\":%s}", i ? "," : "", cur.t[i].n, cur.t[i].lba, cur.t[i].audio ? "true" : "false");
  n += snprintf(out + n, sizeof out - n, "],\"cdtext\":\"");
  int text = cur.state == 3 && !fake ? read_cdtext(cur.dev) : 0;
  for (int i = 0; i < text; i++) n += snprintf(out + n, sizeof out - n, "%02x", cdtext[i]);
  n += snprintf(out + n, sizeof out - n, "\"}\n");
  put(out, (size_t)n);
}

// ---------- reading audio ----------
static int read_sectors(int lba, int count, unsigned char *buf) {
  if (fake) {
    char p[1024];
    if (!fake_file("disc", p, sizeof p)) return -1;
    if (read_fd < 0) { fake_file("disc.pcm", p, sizeof p); read_fd = open(p, O_RDONLY); }
    ssize_t got = read_fd < 0 ? -1 : pread(read_fd, buf, (size_t)count * SECTOR, (off_t)lba * SECTOR);
    if (got < 0) return -1;
    memset(buf + got, 0, (size_t)(count * SECTOR - got));
    return 0;
  }
  if (cur.state != 3) return -1;
  if (read_fd < 0) {
    read_fd = open(cur.dev, O_RDONLY | O_NONBLOCK);
    if (read_fd < 0) return -1;
    ioctl(read_fd, CDROM_SELECT_SPEED, 8); // plenty for listening, and much quieter than full speed
  }
  struct cdrom_read_audio ra;
  memset(&ra, 0, sizeof ra);
  ra.addr.lba = lba; ra.addr_format = CDROM_LBA; ra.nframes = count; ra.buf = buf;
  if (ioctl(read_fd, CDROMREADAUDIO, &ra) == 0) return 0;
  if (errno == ENOMEDIUM || errno == ENODEV || errno == ENXIO) return -1;
  // Scratched: go sector by sector and leave silence where it can't be read, like a CD player would.
  int bad = 0;
  for (int i = 0; i < count; i++) {
    ra.addr.lba = lba + i; ra.addr_format = CDROM_LBA; ra.nframes = 1; ra.buf = buf + i * SECTOR;
    if (bad < 6 && ioctl(read_fd, CDROMREADAUDIO, &ra) == 0) { bad = 0; continue; }
    if (errno == ENOMEDIUM || errno == ENODEV || errno == ENXIO) return -1;
    bad++;
    memset(buf + i * SECTOR, 0, SECTOR);
  }
  return 0;
}

static int eject(void) {
  close_reader();
  if (fake) { char p[1024], q[1040]; if (!fake_file("disc", p, sizeof p)) return 0; snprintf(q, sizeof q, "%s.out", p); return rename(p, q) == 0; }
  if (cur.state < 1) return 0;
  int fd = open(cur.dev, O_RDONLY | O_NONBLOCK);
  if (fd < 0) return 0;
  ioctl(fd, CDROM_LOCKDOOR, 0);
  int ok = ioctl(fd, CDROMEJECT, 0) == 0;
  close(fd);
  if (ok) return 1;
  // The desktop may have the disc open too, which blocks the normal way. Ask the drive directly.
  fd = open(cur.dev, O_RDWR | O_NONBLOCK);
  if (fd < 0) return 0;
  unsigned char allow[6] = { 0x1e, 0, 0, 0, 0, 0 }, open_tray[6] = { 0x1b, 0, 0, 0, 2, 0 };
  scsi(fd, allow, 6, NULL, 0, 5000);
  ok = scsi(fd, open_tray, 6, NULL, 0, 15000) >= 0;
  close(fd);
  return ok;
}

static void command(const char *line) {
  char head[64];
  int seq, lba, count;
  if (sscanf(line, "r %d %d %d", &seq, &lba, &count) == 3) {
    int ok = count > 0 && count <= MAX_READ && lba >= 0 && read_sectors(lba, count, pcm) == 0;
    int n = ok ? snprintf(head, sizeof head, "D %d %d\n", seq, count * SECTOR) : snprintf(head, sizeof head, "E %d\n", seq);
    put(head, (size_t)n);
    if (ok) put(pcm, (size_t)count * SECTOR); else look();
  } else if (line[0] == 'e') {
    put(eject() ? "X 1\n" : "X 0\n", 4);
    look();
  }
}

int main(int argc, char **argv) {
  if (argc == 3 && !strcmp(argv[1], "--fake")) fake = argv[2];
  char buf[4096]; size_t used = 0;
  look();
  long checked = now_ms();
  for (;;) {
    long wait = CHECK_MS - (now_ms() - checked);
    if (wait <= 0) { look(); checked = now_ms(); wait = CHECK_MS; }
    struct pollfd p = { 0, POLLIN, 0 };
    if (poll(&p, 1, (int)wait) <= 0) continue;
    ssize_t n = read(0, buf + used, sizeof buf - used - 1);
    die_if(n <= 0);
    used += (size_t)n; buf[used] = 0;
    char *start = buf, *nl;
    while ((nl = strchr(start, '\n'))) { *nl = 0; command(start); start = nl + 1; }
    used = strlen(start);
    memmove(buf, start, used);
    if (used >= sizeof buf - 1) used = 0;
  }
}
