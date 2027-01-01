# Git auto-deploy (pull)

This repository is watched by a small daemon on the Arvan server. Any push to
`main` is deployed within a few seconds by the  existing forced-command deploy
script (`/usr/local/bin/pikoya-deploy`), with no inbound connection to the
server.

- Site files live in `site/`; the daemon archives exactly that directory.
- The daemon polls `main` every 5 seconds and keeps its state in
  `/var/lib/pikoya-git-deploy/state.json`.
- Logs: `journalctl -u pikoya-git-deploy -f`
- Each deployed release contains `pikoya-release.txt` with the commit SHA.
- Rolling back: `git revert <sha>` and push; or use the bot review rollback.
- Manual emergency activation: use the usual `activate <site> <release>` verb
  with `/usr/local/bin/pikoya-deploy`.

Install once on the server:

```bash
rm -rf /tmp/pikoya-deploy
git clone --depth 1 https://github.com/mahdi-vakili/pikoya-site-lida-asadi.git /tmp/pikoya-deploy
sudo bash /tmp/pikoya-deploy/ops/autodeploy/install.sh asadi
```

Requirements on the server: `git`, `python3`, `/usr/local/bin/pikoya-deploy`,
the `deploy` user, and `/etc/pikoya-deploy/sites` containing `asadi`.
