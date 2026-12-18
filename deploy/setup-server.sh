#!/usr/bin/env bash
# Prepares a fresh Ubuntu server (24.04 or newer) for the app. Run it once, as root:
#   sudo bash deploy/setup-server.sh
# Safe to run again: every step checks or overwrites its own work.
set -euo pipefail
[ "$(id -u)" = 0 ] || { echo "Run this with sudo."; exit 1; }
user=${SUDO_USER:-ubuntu}
export DEBIAN_FRONTEND=noninteractive

echo "== 1/4 System updates, and automatic security updates from now on"
apt-get update -q
apt-get upgrade -yq
apt-get install -yq ca-certificates curl unattended-upgrades
cat > /etc/apt/apt.conf.d/20auto-upgrades <<'CONF'
APT::Periodic::Update-Package-Lists "1";
APT::Periodic::Unattended-Upgrade "1";
CONF

echo "== 2/4 2 GB of swap: disk used as spare memory, so a busy moment does not kill the app"
if [ -z "$(swapon --show --noheadings)" ]; then
  fallocate -l 2G /swapfile
  chmod 600 /swapfile
  mkswap /swapfile
  swapon /swapfile
fi
if [ -f /swapfile ] && ! grep -q '^/swapfile ' /etc/fstab; then
  echo '/swapfile none swap sw 0 0' >> /etc/fstab
fi
echo 'vm.swappiness=10' > /etc/sysctl.d/99-swap.conf # use it only when memory is really short
sysctl -q --system

echo "== 3/4 SSH: keys only, no passwords, no root"
cat > /etc/ssh/sshd_config.d/00-hardening.conf <<'CONF'
PasswordAuthentication no
KbdInteractiveAuthentication no
PermitRootLogin no
CONF
sshd -t # stops here if the settings are wrong, before they can lock anyone out
systemctl reload ssh

echo "== 4/4 Docker, from Docker's own signed package source"
install -m 0755 -d /etc/apt/keyrings
curl -fsSL https://download.docker.com/linux/ubuntu/gpg -o /etc/apt/keyrings/docker.asc
chmod a+r /etc/apt/keyrings/docker.asc
# shellcheck source=/dev/null
. /etc/os-release
echo "deb [arch=$(dpkg --print-architecture) signed-by=/etc/apt/keyrings/docker.asc] https://download.docker.com/linux/ubuntu $VERSION_CODENAME stable" \
  > /etc/apt/sources.list.d/docker.list
apt-get update -q
apt-get install -yq docker-ce docker-ce-cli containerd.io docker-buildx-plugin docker-compose-plugin
systemctl enable --now docker
usermod -aG docker "$user"

echo
echo "Done. Sign out and in again, so that $user may use Docker without sudo."
[ ! -f /var/run/reboot-required ] || echo "The updates need a restart: sudo reboot"
