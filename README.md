# Personal DevOps Portfolio

A personal portfolio website, built and shipped as a complete DevOps project: static site on **private S3 + CloudFront**, infrastructure as code with **Terraform**, and automated deployments with **GitHub Actions** using **OIDC** (no long-lived AWS keys).

**Live site:** https://d2l6keyqt0s695.cloudfront.net

## Architecture

```mermaid
flowchart LR
    Dev([Developer]) -->|git push to main| GH[GitHub Repo]
    GH --> GA[GitHub Actions]
    GA -->|OIDC token| STS[AWS STS]
    STS -->|temporary credentials| GA
    GA -->|s3 sync| S3[(Private S3 Bucket)]
    GA -->|invalidation| CF[CloudFront]
    User([Visitor]) -->|HTTPS| CF
    CF -->|Origin Access Control| S3
```

## How it works

1. The site (HTML, CSS, JS, assets) lives in a **private S3 bucket**. Public access is fully blocked.
2. **CloudFront** is the only way in. It reads from S3 through **Origin Access Control (OAC)** and serves the site over HTTPS.
3. Every push to `main` triggers a **GitHub Actions** workflow that syncs the files to S3 and invalidates the CloudFront cache.
4. The workflow authenticates to AWS using **OIDC**: GitHub issues a short-lived token, and AWS STS exchanges it for temporary credentials by assuming an IAM role. No access keys are stored in GitHub.
5. All infrastructure is defined in **Terraform**, with remote state in a dedicated S3 bucket.

## Tech stack

| Area | Tools |
|------|-------|
| Hosting | Amazon S3, Amazon CloudFront (OAC) |
| Infrastructure as Code | Terraform (remote state in S3) |
| CI/CD | GitHub Actions |
| Authentication | GitHub OIDC + AWS IAM role |
| Frontend | HTML, CSS, JavaScript |
| Dev environment | WSL Ubuntu, Git, Vim |

## Repository structure

```
portfolio-site/
├── index.html
├── style.css
├── script.js
├── assets/
├── Mohamed_Salah_CV.pdf
├── terraform/
│   ├── versions.tf      # providers and remote backend
│   ├── main.tf          # S3 bucket, CloudFront, OAC, bucket policy
│   ├── github-oidc.tf   # OIDC provider and deploy role
│   └── outputs.tf
├── .github/workflows/deploy.yml
└── screenshots/
```

## Walkthrough

### 1. Provisioning the infrastructure with Terraform

`terraform plan` shows the resources to be created.

![Terraform plan](screenshots/01-terraform-plan.png)

`terraform apply` completes successfully.

![Terraform apply complete](screenshots/02-terraform-apply-complete.png)

### 2. Private S3 bucket

The site files are uploaded to the bucket.

![S3 bucket files](screenshots/03-s3-bucket-files.png)

Block Public Access is enabled. The bucket is reachable only through CloudFront.

![S3 block public access](screenshots/04-s3-block-public-access.png)

### 3. Site live on CloudFront

![Site live on CloudFront](screenshots/05-site-live-cloudfront.png)

### 4. Keyless CI/CD with GitHub OIDC

The OIDC identity provider and the deploy role are also created with Terraform.

![Terraform OIDC apply](screenshots/06-terraform-oidc-apply.png)

### 5. A problem I faced and solved: OIDC authentication failure

**The problem.** The first workflow run failed at the AWS credentials step:

```
Not authorized to perform sts:AssumeRoleWithWebIdentity
```

![GitHub Actions OIDC error](screenshots/07-github-actions-oidc-error.png)

**Investigation.** The IAM role trust policy was restricting the `sub` claim to the usual format (`repo:<owner>/<repo>:ref:refs/heads/main`). I added a debug step to the workflow to print the claim GitHub actually sends, and found it now includes immutable numeric IDs:

```
repo:<owner>@<owner_id>/<repo>@<repo_id>:ref:refs/heads/main
```

![OIDC subject claim](screenshots/08-oidc-subject-claim.png)

**Fix.** I updated the trust policy condition in Terraform to match the real subject claim, and re-applied. The workflow then ran successfully.

![GitHub Actions success](screenshots/09-github-actions-success.png)

**Lesson learned.** When an OIDC trust policy fails, don't guess the claim format. Inspect the actual token claims and match the condition against them, keeping it as narrow as possible (one repo, one branch).

### 6. Auto-deploy test

To verify the full pipeline, I changed the footer text and pushed to `main`. A few moments later, the change was live on the CloudFront URL without any manual step.

![Auto-deploy result](screenshots/10-auto-deploy-result.png)

## Deploy it yourself

**Prerequisites:** an AWS account, Terraform, and the AWS CLI.

**1. Infrastructure (applied locally)**

```bash
cd terraform
terraform init
terraform plan
terraform apply
```

- The remote state bucket must exist before `terraform init`. Create it first, or change the `backend` block in `versions.tf`.
- S3 bucket names are globally unique, so change the names in `main.tf`.
- In `github-oidc.tf`, update the trust policy to your own GitHub repository (see the OIDC troubleshooting section above for the exact `sub` claim format).

**2. Point the workflow at your resources**

Edit the `env` block at the top of `.github/workflows/deploy.yml`:

```yaml
env:
  AWS_REGION: <your-region>
  ROLE_ARN: <output of the Terraform deploy role>
  BUCKET: <your site bucket>
  DISTRIBUTION_ID: <your CloudFront distribution ID>
```

These are plain identifiers, not secrets: authentication happens through OIDC, so no AWS keys are stored in GitHub.

**3. Deploy**

Push to `main`. The workflow syncs the site to S3 and invalidates the CloudFront cache. Changes that only touch `terraform/`, `screenshots/` or `README.md` don't trigger a deploy (`paths-ignore`). You can also run the workflow manually from the Actions tab (`workflow_dispatch`).

## Monitoring & Click Tracking

The site tracks visits and button clicks with a small serverless backend, and everything is monitored from a CloudWatch dashboard provisioned with Terraform.

```mermaid
flowchart LR
    V[Visitor] --> CF[CloudFront + S3]
    CF -- tracker.js --> API[API Gateway]
    API --> L[Lambda]
    L --> DDB[(DynamoDB)]
    L -- EMF metrics --> CW[CloudWatch]
    CF -- metrics --> CW
    CW --> D[Dashboard]
```

### How it works
- `tracker.js` sends one `visit` per session, plus a click event for any element with a `data-track` attribute.
- API Gateway (HTTP API) forwards `POST /click` to a Python Lambda, which increments a counter in DynamoDB (on-demand).
- The Lambda also emits a custom CloudWatch metric (`Portfolio/Clicks`, dimension `Button`) using Embedded Metric Format.
- The Lambda only accepts a fixed allow-list of button names.

### Dashboard
![CloudWatch dashboard](screenshots/cloudwatch-dashboard.png)

- Clicks per button
- CloudFront requests, bandwidth, and 4xx/5xx error rates
- Tracker Lambda invocations and errors

### Design notes
- Everything (Lambda, DynamoDB, API, IAM, dashboard) is defined in Terraform under `terraform/`.
- API Gateway throttling (burst 10, rate 5 req/s) limits fake or abusive traffic.
- Least-privilege IAM: the Lambda can only `UpdateItem` on one table and write to its own log group.
- Designed to stay inside the AWS free tier (on-demand DynamoDB, 10 custom metrics).

## Roadmap

- [ ] Custom domain with HTTPS
- [x] Contact section
- [ ] Project demo videos linked to their GitHub repositories
- [ ] Live DevOps dashboard section

## Author

**Mohamed Salah Shawky**, Junior Cloud DevOps Engineer
GitHub: [mohamedsala7320-sudo](https://github.com/mohamedsala7320-sudo)
