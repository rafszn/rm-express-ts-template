# Single Instance VPS Deployment Runbook

> **Before you begin**
>
> Replace every placeholder such as `<VPS_HOST>` and `<STAGING_DOMAIN>` with your own value. Do not leave angle brackets in commands or configuration.
>
> This guide uses an Ubuntu virtual machine, GitHub Actions, GHCR, Docker Compose, and Caddy. Azure instructions are called out separately. The Docker Compose service, image, ports, and required environment variables are specific to this monolith.

## 1. Deployment overview

The application is a Node.js API gateway in one Docker image. MongoDB is external to Compose. Caddy runs on the VM and provides public HTTPS.

| Request    | Public host           | Caddy forwards to | Compose project      | Environment       |
| ---------- | --------------------- | ----------------- | -------------------- | ----------------- |
| Production | `<PRODUCTION_DOMAIN>` | `127.0.0.1:5000`  | `gateway-production` | `.env.production` |
| Staging    | `<STAGING_DOMAIN>`    | `127.0.0.1:5001`  | `gateway-staging`    | `.env.staging`    |

Inside the container, Node listens on port `8080`. Compose binds the host ports to loopback, so ports `5000`, `5001`, and `8080` must not be opened to the internet.

The release image is published to GHCR and deployed by digest. The VPS does not build application images.

| GitHub event                                                  | Result                                                                                                                         |
| ------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------ |
| Pull request to `main`                                        | Builds the image without publishing or deploying                                                                               |
| Push to `main`                                                | Builds and publishes the image, then deploys it to staging                                                                     |
| Manual run of **Build and publish gateway image** from `main` | Builds and deploys to staging; `promote_to_production` can deploy that run’s image digest to production after staging succeeds |

`Deploy Compose gateway` is a reusable workflow. It is called by the publishing workflow and is not run manually by itself.

The service has in memory quota and broker state. Run one gateway container per environment. This is not a horizontally scaled deployment.

The root path `/` returns JSON. Use `/health` to check service health and `/docs` to open the API documentation.

## 2. Values to replace

| Placeholder           | Example value              | Used for                           |
| --------------------- | -------------------------- | ---------------------------------- |
| `<GITHUB_OWNER>`      | `example-org`              | GitHub account or organization     |
| `<REPOSITORY>`        | `example-repo`             | GitHub repository and GHCR package |
| `<VPS_HOST>`          | `20.0.11.10` or a DNS name | GitHub Actions SSH connection      |
| `<VPS_USER>`          | `deploy`                   | Ubuntu deployment account          |
| `<VPS_PUBLIC_IP>`     | `20.0.11.10`               | DNS records and network rules      |
| `<PRODUCTION_DOMAIN>` | `api.example.com`          | Production Caddy site              |
| `<STAGING_DOMAIN>`    | `staging-api.example.com`  | Staging Caddy site                 |
| `<APP_DIR>`           | `$HOME/opt/app`            | Runtime files on the VPS           |

## 3. Provision the VM and allow network traffic

### 3.1 VM requirements

Choose a VM with:

1. Ubuntu Server for the operating system.
2. An `x86_64` or `amd64` CPU architecture. The current publishing workflow builds `linux/amd64`.
3. A static public IPv4 address, or a stable DNS name pointing to one.
4. A dedicated nonroot Linux deployment account.
5. SSH key authentication. Keep the private login key on your workstation, not on the VM.

If you want to use an ARM VM, update the publishing workflow platform and verify that all native Node dependencies support the target architecture.

### 3.2 Required inbound rules

Configure both the provider firewall and the Ubuntu firewall. A rule in only one firewall is not enough.

| Port | Protocol | Source                                                        | Purpose                                                            |
| ---- | -------- | ------------------------------------------------------------- | ------------------------------------------------------------------ |
| 22   | TCP      | Admin workstation and the chosen GitHub Actions runner access | SSH                                                                |
| 80   | TCP      | Internet                                                      | Caddy redirects to HTTPS and completes HTTP certificate challenges |
| 443  | TCP      | Internet                                                      | Public HTTPS through Caddy                                         |
| 5000 | TCP      | Do not allow public access                                    | Production is bound to loopback                                    |
| 5001 | TCP      | Do not allow public access                                    | Staging is bound to loopback                                       |
| 8080 | TCP      | Do not allow public access                                    | Container port only                                                |

The current GitHub Actions workflow uses GitHub hosted runners, whose outbound IP addresses can change. A network rule that allows SSH only from your laptop can prevent deployment. Use a static egress runner, maintain an appropriate GitHub Actions IP allowlist, or choose another controlled runner network. Do not assume the runner shares your workstation’s IP.

### 3.3 Azure Network Security Group instructions

In Azure Portal:

1. Open **Virtual machines**, then select the VM.
2. Select **Networking**, then **Network settings**.
3. Open the Network Security Group attached to the VM network interface.
4. Select **Create port rule**, then **Inbound port rule**.
5. Create TCP allow rules for ports 80 and 443.

For each web rule, use:

| Field                   | HTTP rule          | HTTPS rule           |
| ----------------------- | ------------------ | -------------------- |
| Source                  | Any                | Any                  |
| Source port ranges      | `*`                | `*`                  |
| Destination             | Any                | Any                  |
| Destination port ranges | `80`               | `443`                |
| Protocol                | TCP                | TCP                  |
| Action                  | Allow              | Allow                |
| Priority                | An unused value    | Another unused value |
| Name                    | `Allow-Caddy-HTTP` | `Allow-Caddy-HTTPS`  |

Azure evaluates a lower priority number before a higher one. The default inbound deny rule is normally priority `65500`. Use unused custom priorities below it. For example, if SSH already uses priority `300`, use `310` for HTTP and `320` for HTTPS.

If a Network Security Group is attached to both the network interface and subnet, check both. A deny rule at either level can block the request. Use **Effective security rules** to confirm the final result.

### 3.4 Other cloud providers

Use the provider’s equivalent security group, firewall, or network policy. Add inbound TCP 80 and 443 to the VM. Add SSH access on TCP 22 for your administrator and deployment runner. Do not expose the application ports.

<!-- ### 3.5 Configure UFW on Ubuntu

After confirming SSH is allowed by the provider firewall, configure UFW on the VM:

```bash
sudo apt update
sudo apt install -y ufw

sudo ufw allow OpenSSH
sudo ufw allow 80/tcp
sudo ufw allow 443/tcp
sudo ufw status verbose
sudo ufw enable
```

Do not enable UFW until the SSH rule is present. Do not add UFW rules for ports 5000, 5001, or 8080. -->

## 4. Connect from WSL Ubuntu

Run these commands in **WSL Ubuntu**, not Windows PowerShell.

Install the SSH client if needed:

```bash
sudo apt update
sudo apt install -y openssh-client
```

Create a private SSH directory and set variables. Replace the Windows user and key path with your actual values:

```bash
mkdir -p "$HOME/.ssh"
chmod 700 "$HOME/.ssh"

export APP_SLUG="app"
export VPS_HOST="<VPS_PUBLIC_IP_OR_DNS>"
export VPS_USER="<VPS_USER>"
export LOGIN_KEY="$HOME/.ssh/${APP_SLUG}-vm-login.pem"

cp "/mnt/c/Users/<WINDOWS_USER>/Downloads/<VM_LOGIN_KEY>.pem" "$LOGIN_KEY"
chmod 600 "$LOGIN_KEY"
```

If the login key is already stored in WSL, set `LOGIN_KEY` to that path instead of copying it.

Connect to Ubuntu:

```bash
ssh -i "$LOGIN_KEY" -o IdentitiesOnly=yes "$VPS_USER@$VPS_HOST"
```

On the first connection, compare the displayed server fingerprint with the fingerprint from the cloud console or another trusted source before accepting it.

After connecting, verify the VM and account:

```bash
whoami
hostnamectl
cat /etc/os-release
uname -m
```

The account should be `<VPS_USER>`. The architecture should be `x86_64` for the current image workflow.

## 5. Install Git and Docker on Ubuntu

Update Ubuntu and install required tools:

```bash
sudo apt update
sudo apt upgrade -y
sudo apt install -y ca-certificates curl git gnupg
```

Install Docker Engine and the Compose plugin from Docker’s Ubuntu package repository:

```bash
sudo install -m 0755 -d /etc/apt/keyrings

sudo curl -fsSL https://download.docker.com/linux/ubuntu/gpg \
  -o /etc/apt/keyrings/docker.asc

sudo chmod a+r /etc/apt/keyrings/docker.asc
```

```bash
echo \
  "deb [arch=$(dpkg --print-architecture) signed-by=/etc/apt/keyrings/docker.asc] https://download.docker.com/linux/ubuntu $(. /etc/os-release && echo "$VERSION_CODENAME") stable" | \
  sudo tee /etc/apt/sources.list.d/docker.list > /dev/null
```

```bash
sudo apt update
sudo apt install -y docker-ce docker-ce-cli containerd.io docker-buildx-plugin docker-compose-plugin
sudo systemctl enable --now docker
```

Allow the deployment account to run Docker, then disconnect and reconnect SSH so the new group membership applies:

```bash
sudo usermod -aG docker "$USER"
exit
```

Reconnect from WSL with the SSH command in section 4. Verify Docker:

```bash
docker --version
docker compose version
docker run hello-world
```

The Docker group grants root level access to the VM. Use a dedicated deployment account.

## 6. Prepare the runtime directory

The current gateway deployment workflow stores environment files and its active Compose definition in `$HOME/opt/inference`.

On the VM, as the deployment account:

```bash
mkdir -p "$HOME/opt/inference"
chmod 700 "$HOME/opt/inference"
cd "$HOME/opt/inference"
```

If this is a template for another application, choose a runtime directory and update `app_dir` in `.github/workflows/deploy-compose.yml` to the same path.

### Optional repository checkout

The current automated deployment does **not** clone the application repository on the VPS. GitHub Actions checks out the repository on the runner and uploads the Compose definition to the VPS over SSH. A VPS checkout is not required for deployment.

If you want a separate checkout for reading source or manual maintenance, clone it to a separate directory such as `$HOME/src/<REPOSITORY>`, not the runtime directory.

For a public repository:

```bash
mkdir -p "$HOME/src"
git clone "https://github.com/<GITHUB_OWNER>/<REPOSITORY>.git" "$HOME/src/<REPOSITORY>"
```

For a private repository, use a separate read only repository Deploy Key:

1. On the VPS, generate a key pair dedicated to reading this repository:

   ```bash
   ssh-keygen -t ed25519 -C "<APP_SLUG>-vps-readonly" -f "$HOME/.ssh/<APP_SLUG>-repo-readonly"
   ```

   At the passphrase prompt, set a passphrase if you will enter it when using the key. For unattended pulls, an unencrypted key is easier to use but must be protected carefully.

2. Display the public key:

   ```bash
   cat "$HOME/.ssh/<APP_SLUG>-repo-readonly.pub"
   ```

3. In GitHub, open the repository’s **Settings → Deploy keys** and add the public key. Leave write access disabled.
4. Clone with that key:

   ```bash
   mkdir -p "$HOME/src"
   GIT_SSH_COMMAND="ssh -i $HOME/.ssh/<APP_SLUG>-repo-readonly -o IdentitiesOnly=yes" \
     git clone "git@github.com:<GITHUB_OWNER>/<REPOSITORY>.git" \
     "$HOME/src/<REPOSITORY>"
   ```

This repository key is not used by GitHub Actions and is separate from both the VM login key and the Actions to VPS key.

## 7. Create DNS records and configure Caddy

### 7.1 DNS records

At your DNS provider, create these records:

| Type | Name                  | Address           | Proxy mode |
| ---- | --------------------- | ----------------- | ---------- |
| A    | `<PRODUCTION_DOMAIN>` | `<VPS_PUBLIC_IP>` | DNS only   |
| A    | `<STAGING_DOMAIN>`    | `<VPS_PUBLIC_IP>` | DNS only   |

For Cloudflare, use **DNS only** with the standard Caddy configuration in this guide. Do not add AAAA records unless IPv6 is configured on the VM. Remove old records that point either hostname to another hosting platform.

From WSL, check the IPv4 records:

```bash
getent ahostsv4 "<PRODUCTION_DOMAIN>"
getent ahostsv4 "<STAGING_DOMAIN>"
```

Both should resolve to `<VPS_PUBLIC_IP>`.

### 7.2 Install Caddy

Caddy runs on the Ubuntu host, outside Docker. It receives public traffic and forwards requests to the Compose loopback ports.

Install Caddy from its official Ubuntu package repository:

```bash
sudo apt install -y debian-keyring debian-archive-keyring apt-transport-https curl gnupg
sudo install -m 0755 -d /usr/share/keyrings

curl -1sLf https://dl.cloudsmith.io/public/caddy/stable/gpg.key | \
  sudo gpg --dearmor -o /usr/share/keyrings/caddy-stable-archive-keyring.gpg

curl -1sLf https://dl.cloudsmith.io/public/caddy/stable/debian.deb.txt | \
  sudo tee /etc/apt/sources.list.d/caddy-stable.list

sudo apt update
sudo apt install -y caddy
sudo systemctl enable --now caddy
```

### 7.3 Configure Caddy

Edit the Caddyfile:

```bash
sudo nano /etc/caddy/Caddyfile
```

Replace the example domains with your actual staging and production hostnames:

```caddyfile
api.example.com {
    reverse_proxy 127.0.0.1:5000
}

staging-api.example.com {
    reverse_proxy 127.0.0.1:5001
}
```

Format, validate, and reload:

```bash
sudo caddy fmt --overwrite /etc/caddy/Caddyfile
sudo caddy validate --config /etc/caddy/Caddyfile
sudo systemctl reload caddy
sudo systemctl status caddy --no-pager
```

Check listeners and certificate activity:

```bash
sudo ss -ltnp | grep -E ':(80|443)\b'
sudo journalctl -u caddy -n 100 --no-pager
```

Caddy obtains and renews certificates automatically when DNS points directly to the VM and TCP 80 and 443 can reach Caddy through both the cloud firewall and UFW. If using a DNS proxy instead of DNS only, configure the origin TLS mode and certificate challenge method for that provider.

## 8. Create the staging and production environment files

The workflow expects two files in `$HOME/opt/inference`:

```bash
cd "$HOME/opt/inference"
touch .env.staging .env.production
chmod 600 .env.staging .env.production
```

Never commit these files or paste their contents into chat or workflow logs.

### 8.1 Required values

| Variable               | Requirement                                                                                                     |
| ---------------------- | --------------------------------------------------------------------------------------------------------------- |
| `GATEWAY_IMAGE`        | Blank only before the first deployment. The workflow writes a pinned GHCR digest after a successful deployment. |
| `APP_ENV_FILE`         | `.env.staging` for staging or `.env.production` for production                                                  |
| `GATEWAY_HOST_PORT`    | `5001` for staging or `5000` for production                                                                     |
| `MONGO_URL`            | MongoDB connection string reachable from the VM                                                                 |
| `SUPER_ADMIN_USERNAME` | 3 to 64 characters; letters, numbers, dot, underscore, and hyphen                                               |
| `SUPER_ADMIN_PASSWORD` | 12 to 128 characters                                                                                            |
| `ADMIN_JWT_SECRET`     | At least 32 characters                                                                                          |
| `FOUNDRY_BASE_URL`     | HTTPS Azure OpenAI v1 endpoint ending in `/openai/v1`, without query or fragment                                |
| `FOUNDRY_API_KEY`      | Nonempty provider key                                                                                           |

The Compose file sets `NODE_ENV=production` and `PORT=8080` inside the container. Do not change the host port values above.

Generate strong values in WSL or on the VM without sharing the output:

```bash
openssl rand -hex 24
openssl rand -hex 32
```

Use the first value for an administrator password if appropriate and the second for `ADMIN_JWT_SECRET`.

### 8.2 Staging file

Edit the staging file:

```bash
nano .env.staging
```

Use this template, replacing every placeholder:

```dotenv
GATEWAY_IMAGE=
APP_ENV_FILE=.env.staging
GATEWAY_HOST_PORT=5001

MONGO_URL='mongodb+srv://<DB_USER>:<URL_ENCODED_PASSWORD>@<CLUSTER>/<STAGING_DATABASE>?retryWrites=true&w=majority'
SUPER_ADMIN_USERNAME=<STAGING_ADMIN_USERNAME>
SUPER_ADMIN_PASSWORD='<STAGING_ADMIN_PASSWORD>'
ADMIN_JWT_SECRET=<RANDOM_SECRET_AT_LEAST_32_CHARACTERS>

FOUNDRY_BASE_URL=https://<RESOURCE>.openai.azure.com/openai/v1
FOUNDRY_API_KEY=<STAGING_FOUNDRY_KEY>

FOUNDRY_MAX_REQUEST_TOKENS=150000
FOUNDRY_DEFAULT_OUTPUT_RESERVATION_TOKENS=16384
```

### 8.3 Production file

Edit the production file with separate credentials and a separate database:

```bash
nano .env.production
```

```dotenv
GATEWAY_IMAGE=
APP_ENV_FILE=.env.production
GATEWAY_HOST_PORT=5000

MONGO_URL='mongodb+srv://<DB_USER>:<URL_ENCODED_PASSWORD>@<CLUSTER>/<PRODUCTION_DATABASE>?retryWrites=true&w=majority'
SUPER_ADMIN_USERNAME=<PRODUCTION_ADMIN_USERNAME>
SUPER_ADMIN_PASSWORD='<PRODUCTION_ADMIN_PASSWORD>'
ADMIN_JWT_SECRET=<RANDOM_SECRET_AT_LEAST_32_CHARACTERS>

FOUNDRY_BASE_URL=https://<RESOURCE>.openai.azure.com/openai/v1
FOUNDRY_API_KEY=<PRODUCTION_FOUNDRY_KEY>

FOUNDRY_MAX_REQUEST_TOKENS=150000
FOUNDRY_DEFAULT_OUTPUT_RESERVATION_TOKENS=16384
```

Do not use the staging database or administrator credentials for production. URL encode reserved characters in MongoDB credentials. Quote values containing dollar signs so Compose does not interpolate them.

Optional request reservation variables have defaults in the application. Optional mail, storage, and Redis variables are only needed if those integrations are configured.

Set permissions after editing:

```bash
chmod 600 .env.staging .env.production
```

The administrator seed creates the account only if the configured username is missing. Changing `SUPER_ADMIN_PASSWORD` later does not rotate an existing password.

At startup, Mongoose synchronizes model indexes. Review index changes and back up the production database before the first production deployment. The MongoDB account needs permission to create indexes.

## 9. Authenticate the VPS to GHCR

GitHub Actions uses `GITHUB_TOKEN` to publish images. The VPS needs its own package read credential to pull private GHCR images.

1. Create a GitHub personal access token with `read:packages` access to the image package.
2. On the VPS, as the same Linux account used by `VPS_USER`, log in interactively:

   ```bash
   docker login ghcr.io --username <GITHUB_OWNER>
   ```

3. Paste the token at the password prompt.
4. Protect Docker’s saved login file:

   ```bash
   chmod 600 "$HOME/.docker/config.json"
   ```

Do not put this token in either environment file, in Git, or in a shell command. If the workflow connects as a different Linux account, log in as that account instead.

## 10. Configure GitHub Actions access to the VPS

Three SSH values have different jobs:

| Value                     | Direction                                   | Where it belongs          |
| ------------------------- | ------------------------------------------- | ------------------------- |
| VM login private key      | WSL workstation to VPS                      | Keep private in WSL       |
| `VPS_SSH_KEY` private key | GitHub Actions runner to VPS                | GitHub Environment secret |
| `VPS_KNOWN_HOSTS`         | Verifies the VPS identity to GitHub Actions | GitHub Environment secret |

The Actions key is not the VM login key and is not a repository Deploy Key.

### 10.1 Generate the Actions key in WSL Ubuntu

Back in WSL, set a key path and create a separate Ed25519 key:

```bash
export ACTIONS_KEY="$HOME/.ssh/${APP_SLUG}-github-actions"
ssh-keygen -t ed25519 -C "${APP_SLUG}-github-actions" -f "$ACTIONS_KEY"
```

At the passphrase prompts, press Enter twice. GitHub Actions cannot answer an interactive passphrase prompt. Keep the private key file secure.

### 10.2 Install the public key on the VPS

Append the public key to the deployment account’s `authorized_keys` file. This command preserves existing keys:

```bash
cat "$ACTIONS_KEY.pub" | ssh -i "$LOGIN_KEY" \
  -o IdentitiesOnly=yes \
  "$VPS_USER@$VPS_HOST" \
  'umask 077; mkdir -p ~/.ssh; cat >> ~/.ssh/authorized_keys; chmod 700 ~/.ssh; chmod 600 ~/.ssh/authorized_keys'
```

Test the new key from WSL:

```bash
ssh -i "$ACTIONS_KEY" -o IdentitiesOnly=yes "$VPS_USER@$VPS_HOST" 'whoami'
```

It should print the deployment username. Do not continue if the key cannot connect.

### 10.3 Create and verify `VPS_KNOWN_HOSTS`

The known hosts entry lets the workflow confirm it reached the intended VM. Do not trust `ssh-keyscan` output without checking its fingerprint.

On the VM, read the public Ed25519 host key fingerprint through your existing trusted SSH connection:

```bash
ssh -i "$LOGIN_KEY" -o IdentitiesOnly=yes "$VPS_USER@$VPS_HOST" \
  'ssh-keygen -lf /etc/ssh/ssh_host_ed25519_key.pub'
```

In WSL, scan the same host value that will be stored as `VPS_HOST`:

```bash
export KNOWN_HOSTS_FILE="$HOME/.ssh/${APP_SLUG}-known-hosts"
ssh-keyscan -H -t ed25519 "$VPS_HOST" > "$KNOWN_HOSTS_FILE"
ssh-keygen -lf "$KNOWN_HOSTS_FILE"
```

Compare the `SHA256` fingerprint from WSL with the fingerprint read from the trusted VM connection. If they do not match, stop and investigate. Do not store an unverified host key.

### 10.4 Add values to GitHub Environments

In the repository, open **Settings → Environments**. Create environments named exactly:

- `staging`
- `production`

In each environment, add these **variables**:

| Name       | Value                                               |
| ---------- | --------------------------------------------------- |
| `VPS_HOST` | The same public IP or direct DNS name scanned above |
| `VPS_USER` | The deployment Linux username                       |

In each environment, add these **secrets**:

| Name              | Value                                                                              |
| ----------------- | ---------------------------------------------------------------------------------- |
| `VPS_SSH_KEY`     | The complete private key file at `$ACTIONS_KEY`, including its begin and end lines |
| `VPS_KNOWN_HOSTS` | The verified line from `$KNOWN_HOSTS_FILE`                                         |

From WSL, copy the private key to the clipboard for pasting into the GitHub secret:

```bash
cat "$ACTIONS_KEY" | clip.exe
```

Paste it into `VPS_SSH_KEY`. Then copy the known hosts line:

```bash
cat "$KNOWN_HOSTS_FILE" | clip.exe
```

Paste it into `VPS_KNOWN_HOSTS`. Clear the clipboard after saving. Never place the private key in the repository, this runbook, or chat.

Set production required reviewers if production approval is needed. Restrict environment deployments to `main`.

The caller workflow must pass these secrets to the reusable workflow. Each staging and production call in `.github/workflows/publish-images.yml` must include:

```yaml
secrets:
  VPS_SSH_KEY: ${{ secrets.VPS_SSH_KEY }}
  VPS_KNOWN_HOSTS: ${{ secrets.VPS_KNOWN_HOSTS }}
```

The reusable workflow declares both under `on.workflow_call.secrets`. Without the caller mapping, the secret expressions are empty even when secret names exist in a GitHub Environment.

## 11. Deploy and verify staging

Push the deployment changes to `main` after configuring the VM, environment files, DNS, Caddy, GHCR login, and GitHub Environments.

A push to `main` builds the image and deploys staging automatically. Pull requests build without deploying.

For a manual first run, open **Actions → Build and publish gateway image → Run workflow**, select `main`, and leave `promote_to_production` disabled.

The reusable deployment job:

1. Checks the selected GitHub Environment values.
2. Connects to the VPS over SSH.
3. Uploads the Compose definition.
4. Validates Compose with the selected environment file.
5. Pulls the image pinned by digest.
6. Starts the gateway.
7. Waits for the container `/health` check.
8. Records the deployed digest in the selected environment file after success.

After staging succeeds, check the VPS:

```bash
cd "$HOME/opt/inference"

docker compose -p gateway-staging --env-file .env.staging config --quiet
docker compose -p gateway-staging --env-file .env.staging ps
docker compose -p gateway-staging --env-file .env.staging logs --tail=100 gateway
curl -i http://127.0.0.1:5001/health
```

From WSL, check the public endpoints:

```bash
curl -i "https://<STAGING_DOMAIN>/health"
curl -i "https://<STAGING_DOMAIN>/docs"
```

Expected results are HTTP 200. `/health` returns JSON. `/docs` returns the browser API documentation. The root path returns JSON and is not a website homepage.

The health route reports process health and queue statistics. It does not continuously check MongoDB. Startup does not listen until MongoDB initialization, index synchronization, administrator seeding, and worker startup have completed.

## 12. Promote to production

Before production:

1. Confirm `.env.production` contains production credentials and `GATEWAY_HOST_PORT=5000`.
2. Confirm production uses a separate MongoDB database or account.
3. Confirm the production GitHub Environment has the right variables, secrets, and reviewers.
4. Confirm staging is healthy through both the loopback and public routes.

To deploy the same image digest to production, manually run **Build and publish gateway image** from `main` with `promote_to_production` enabled. The workflow builds an image for that run, deploys it to staging, and then deploys that same digest to production only if staging succeeds.

Check production:

```bash
cd "$HOME/opt/inference"

docker compose -p gateway-production --env-file .env.production config --quiet
docker compose -p gateway-production --env-file .env.production ps
docker compose -p gateway-production --env-file .env.production logs --tail=100 gateway
curl -i http://127.0.0.1:5000/health
```

From WSL:

```bash
curl -i "https://<PRODUCTION_DOMAIN>/health"
curl -i "https://<PRODUCTION_DOMAIN>/docs"
```

Do not expose the host ports publicly. Caddy is the only public application entry point.

## 13. Rollback and first deployment recovery

### 13.1 Automatic rollback

The workflow keeps a backup of the environment file and Compose definition during deployment. If the new container does not become healthy, it restores the previous configuration and attempts to restart the previous image. The workflow still reports failure because the candidate release failed.

A rollback restores the container and environment configuration. It does not reverse MongoDB changes. Keep database changes compatible with the previous image and maintain a separate database backup plan.

### 13.2 Failed first deployment

On a failed first deployment, there is no previous image digest to restore. The workflow restores the environment file, stops the failed container, and retains it for log inspection. The image value can remain blank. A later deployment refuses to proceed while that unrecorded container exists.

Inspect the staging service:

```bash
docker ps -a \
  --filter label=com.docker.compose.project=gateway-staging \
  --filter label=com.docker.compose.service=gateway
```

Read the failed container logs before removing it:

```bash
docker logs --tail=200 <CONTAINER_ID>
```

After confirming it is the stopped container from the failed first deployment, remove only that container:

```bash
docker rm <CONTAINER_ID>
```

Do not remove a running gateway. Then rerun the failed staging job to reuse its already published image digest, or start a new workflow run from `main`.

### 13.3 Manual rollback

Use the previous pinned image digest printed in the GitHub deployment job. Set `GATEWAY_IMAGE` in the selected environment file to that exact `ghcr.io/...@sha256:...` value. Keep the file permissions restrictive:

```bash
cd "$HOME/opt/inference"
chmod 600 .env.production
nano .env.production
```

For production:

```bash
docker compose -p gateway-production --env-file .env.production pull gateway
docker compose -p gateway-production --env-file .env.production up -d --no-build gateway
docker compose -p gateway-production --env-file .env.production ps
docker compose -p gateway-production --env-file .env.production logs --tail=100 gateway
```

For staging, use project `gateway-staging` and file `.env.staging`. Check `/health` through Caddy after rollback.

Do not remove old GHCR versions until the rollback image is no longer needed.

## 14. Troubleshooting

| Symptom                                                   | Likely cause                                                                           | Check or correction                                                                                         |
| --------------------------------------------------------- | -------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------- |
| `VPS_SSH_KEY` is empty in Actions                         | Caller did not pass the reusable workflow secret, or the selected Environment lacks it | Add the explicit secret mapping to the caller and verify both GitHub Environments                           |
| SSH host key verification fails                           | `VPS_KNOWN_HOSTS` is missing, stale, or for a different `VPS_HOST`                     | Rescan the exact host, compare fingerprints through a trusted connection, and update the Environment secret |
| `awk: unexpected newline`                                 | The deployment script has an AWK condition split across lines                          | Keep the `else if` condition on one line in `.github/workflows/deploy-compose.yml`                          |
| `EACCES: permission denied, mkdir 'logs'`                 | The nonroot Node process cannot create `/app/logs`                                     | The runtime image must create the directory and give it to `node` before `USER node`                        |
| Container is unhealthy or restarting                      | Startup failed, often because of environment validation or MongoDB access              | Check `docker logs --tail=200 <CONTAINER_ID>` and `docker inspect` before retrying                          |
| “Existing gateway container has no recorded image digest” | A stopped container from a failed first deploy remains while `GATEWAY_IMAGE` is blank  | Inspect its logs, confirm it is stopped, remove only that failed container, then retry                      |
| Public request times out                                  | DNS, Caddy, UFW, or provider firewall blocks access                                    | Confirm both hostnames resolve to the VM and inbound TCP 80 and 443 are allowed at both firewall layers     |
| Caddy returns a TLS error                                 | Certificate challenge did not complete                                                 | Verify direct DNS, no incorrect AAAA record, inbound ports 80 and 443, then inspect `journalctl -u caddy`   |
| Vercel `DEPLOYMENT_NOT_FOUND` appears                     | The hostname still points to Vercel                                                    | Replace the stale record with the VM A record and use DNS only for the default Caddy setup                  |
| `/` shows JSON                                            | This API has no homepage                                                               | Use `/docs` for the API documentation and `/health` for the health response                                 |
| Container logs are empty or unavailable                   | The failed container was already replaced or removed                                   | Capture `docker logs` before cleanup or inspect the current Compose service and Caddy logs                  |

Check Caddy on the VM:

```bash
sudo caddy validate --config /etc/caddy/Caddyfile
sudo systemctl status caddy --no-pager
sudo ss -ltnp | grep -E ':(80|443)\b'
sudo journalctl -u caddy -n 100 --no-pager
```

Check the Azure rules, if hosted there, in the Network Security Group attached to the VM network interface or subnet. Confirm the allow rules take effect and that no higher priority deny rule overrides them.

## 15. Fixes confirmed during this deployment

| Failure found                                          | Correction recorded                                                                                                        |
| ------------------------------------------------------ | -------------------------------------------------------------------------------------------------------------------------- |
| Logger failed with `EACCES` while creating `/app/logs` | The runtime image creates `/app/logs` and assigns it to the `node` user before starting Node                               |
| Reusable deployment received blank SSH secrets         | `publish-images.yml` explicitly passes `VPS_SSH_KEY` and `VPS_KNOWN_HOSTS`; `deploy-compose.yml` declares them as required |
| AWK rejected a multiline `else if` condition           | The condition in `read_env_value` is kept on one line                                                                      |
| Retry was blocked after the failed first container     | Inspect logs, remove only the confirmed stopped failed container, then retry                                               |
| Public site timed out despite a healthy container      | Allow TCP 80 and 443 in both UFW and the cloud firewall or security group                                                  |
| Staging hostname reached another hosting provider      | Point its A record directly at the VM and use DNS only with the default Caddy setup                                        |

The current runtime Dockerfile needs this permission fix:

```dockerfile
COPY --from=build --chown=node:node /app /app
RUN mkdir -p /app/logs && chown node:node /app/logs

USER node
```

Do not remove this unless the logger is changed so it no longer writes under `/app/logs`.

## 16. Final checklist

| Check               | Expected result                                                       |
| ------------------- | --------------------------------------------------------------------- |
| VM architecture     | `x86_64` for the current image workflow                               |
| Provider firewall   | TCP 22 for administration and deployment; TCP 80 and 443 for Caddy    |
| UFW                 | SSH, 80, and 443 allowed                                              |
| DNS                 | Both A records point to the VM; no unused AAAA records                |
| Caddy               | Active, listening on 80 and 443, valid configuration                  |
| GHCR                | Deployment account can pull the private package                       |
| Environment files   | Correct staging and production values, mode `600`                     |
| GitHub Environments | `staging` and `production` contain the required variables and secrets |
| Staging             | Compose service is healthy; public `/health` returns 200              |
| Production          | Promoted only after staging passes; public `/health` returns 200      |
| Public ports        | 5000, 5001, and 8080 are not exposed                                  |
