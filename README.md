# Jenkins CI/CD Pipeline for Docker Deployment to AWS EC2

This repository contains a Jenkins pipeline that automates the process of building a Docker image, validating it, and deploying it to an AWS EC2 instance.

## Pipeline Overview

The pipeline performs the following stages:

1. **Checkout** - Retrieves source code from the repository
2. **Build Docker Image** - Creates a Docker image from the Dockerfile
3. **Health Validation** - Runs the container locally and performs health checks
4. **Push to Registry** - Pushes the validated image to Docker registry
5. **Deploy to EC2** - Deploys the container to AWS EC2 instance
6. **Post-Deployment Validation** - Verifies the deployment is successful

## Prerequisites

### 1. Jenkins Server Setup

- Jenkins 2.x or higher installed
- Required Jenkins plugins:
  - Docker Pipeline
  - SSH Agent
  - Git
  - Credentials Binding

### 2. AWS EC2 Instance

- EC2 instance running with Docker installed
- Security group allowing inbound traffic on your application port (default: 80)
- SSH access configured

### 3. Docker Registry

- Docker Hub account or private registry
- Registry credentials

## Configuration Steps

### Step 1: Install Jenkins Plugins

1. Navigate to **Jenkins Dashboard** → **Manage Jenkins** → **Manage Plugins**
2. Go to **Available** tab and search for:
   - Docker Pipeline
   - SSH Agent Plugin
   - Git Plugin
3. Select and click **Install without restart**

### Step 2: Configure Credentials

#### Docker Registry Credentials

1. Go to **Jenkins Dashboard** → **Manage Jenkins** → **Manage Credentials**
2. Click on **(global)** domain
3. Click **Add Credentials**
4. Configure:
   - **Kind**: Username with password
   - **Username**: Your Docker registry username
   - **Password**: Your Docker registry password/token
   - **ID**: `docker-credentials`
   - **Description**: Docker Registry Credentials
5. Click **OK**

#### EC2 SSH Credentials

1. Click **Add Credentials** again
2. Configure:
   - **Kind**: SSH Username with private key
   - **Username**: `ec2-user` (or your EC2 username)
   - **Private Key**: Enter directly or from file (your EC2 .pem key)
   - **ID**: `ec2-ssh-credentials`
   - **Description**: EC2 SSH Key
3. Click **OK**

### Step 3: Configure EC2 Instance

SSH into your EC2 instance and install Docker:

```bash
# Update system
sudo yum update -y

# Install Docker
sudo yum install docker -y

# Start Docker service
sudo systemctl start docker
sudo systemctl enable docker

# Add ec2-user to docker group
sudo usermod -aG docker ec2-user

# Log out and back in for group changes to take effect
```

Configure Docker to access your registry:

```bash
# Login to Docker registry
docker login

# Or for private registry
docker login your-registry.com
```

### Step 4: Create Jenkins Pipeline Job

1. Go to **Jenkins Dashboard** → **New Item**
2. Enter job name (e.g., "docker-deploy-pipeline")
3. Select **Pipeline** and click **OK**
4. In the configuration page:

#### General Section
- Check **GitHub project** (if using GitHub) and enter repository URL

#### Build Triggers
- Check **GitHub hook trigger for GITScm polling** (for automatic builds)
- Or check **Poll SCM** and set schedule (e.g., `H/5 * * * *`)

#### Pipeline Section
- **Definition**: Pipeline script from SCM
- **SCM**: Git
- **Repository URL**: Your repository URL
- **Credentials**: Select your Git credentials (if private repo)
- **Branch Specifier**: `*/main` (or your branch)
- **Script Path**: `Jenkinsfile`

5. Click **Save**

### Step 5: Configure Environment Variables

In your Jenkins job configuration, add these environment variables:

1. Go to job → **Configure** → **Pipeline** section
2. Check **Prepare an environment for the run**
3. Add environment variables:

```properties
APP_NAME=my-app
DOCKER_REGISTRY=docker.io/yourusername
AWS_REGION=us-east-1
EC2_HOST=ec2-xx-xxx-xxx-xxx.compute-1.amazonaws.com
CONTAINER_PORT=8080
HOST_PORT=80
```

**Or** use Jenkins credentials for sensitive values:

1. Go to **Manage Jenkins** → **Manage Credentials**
2. Add credentials of type **Secret text** for each sensitive value
3. Modify Jenkinsfile to use credentials:

```groovy
environment {
    EC2_HOST = credentials('ec2-host')
    DOCKER_REGISTRY = credentials('docker-registry-url')
}
```

### Step 6: Customize for Your Application

#### Update Dockerfile

Modify the `Dockerfile` to match your application stack:

- Change base image (e.g., `python:3.11`, `openjdk:17`, etc.)
- Update build commands
- Adjust exposed ports
- Customize health check endpoint

#### Update Health Check Endpoint

Ensure your application has a health endpoint:

**Node.js Example:**
```javascript
app.get('/health', (req, res) => {
    res.status(200).json({ status: 'healthy' });
});
```

**Python Flask Example:**
```python
@app.route('/health')
def health():
    return {'status': 'healthy'}, 200
```

### Step 7: Configure AWS Security Group

1. Go to **AWS Console** → **EC2** → **Security Groups**
2. Select your EC2 instance's security group
3. Add inbound rules:
   - **Type**: Custom TCP
   - **Port**: 80 (or your HOST_PORT)
   - **Source**: 0.0.0.0/0 (or restrict to specific IPs)
4. Add SSH rule if not present:
   - **Type**: SSH
   - **Port**: 22
   - **Source**: Your Jenkins server IP

## Running the Pipeline

### Manual Trigger

1. Go to your Jenkins job
2. Click **Build Now**
3. Monitor the build progress in **Console Output**

### Automatic Trigger (GitHub Webhook)

1. Go to your GitHub repository → **Settings** → **Webhooks**
2. Click **Add webhook**
3. Configure:
   - **Payload URL**: `http://your-jenkins-url/github-webhook/`
   - **Content type**: application/json
   - **Events**: Just the push event
4. Click **Add webhook**

Now every push to the repository will trigger the pipeline.

## Monitoring and Troubleshooting

### View Build Logs

1. Click on build number in Jenkins
2. Click **Console Output**

### Common Issues

**Issue**: Docker command not found in Jenkins
- **Solution**: Install Docker on Jenkins server and add Jenkins user to docker group

**Issue**: SSH connection refused to EC2
- **Solution**: Check security group rules and verify SSH key is correct

**Issue**: Health check fails
- **Solution**: Verify your application exposes a `/health` endpoint or adjust the health check command

**Issue**: Container fails to start on EC2
- **Solution**: SSH to EC2 and run `docker logs <container-name>` to see error messages

### Verify Deployment

After successful pipeline execution:

```bash
# Check if container is running
ssh ec2-user@your-ec2-host "docker ps"

# View container logs
ssh ec2-user@your-ec2-host "docker logs my-app"

# Test application
curl http://your-ec2-host/health
```

## Pipeline Customization

### Add Testing Stage

Add before the Build stage:

```groovy
stage('Test') {
    steps {
        sh 'npm test'
    }
}
```

### Add Slack Notifications

Install Slack Notification plugin and add to post section:

```groovy
post {
    success {
        slackSend color: 'good', message: "Deployment successful: ${env.JOB_NAME} ${env.BUILD_NUMBER}"
    }
    failure {
        slackSend color: 'danger', message: "Deployment failed: ${env.JOB_NAME} ${env.BUILD_NUMBER}"
    }
}
```

### Blue-Green Deployment

Modify the Deploy stage to keep old container running until new one is validated:

```groovy
stage('Deploy to EC2') {
    steps {
        script {
            sshagent(['ec2-ssh-credentials']) {
                sh """
                    ssh -o StrictHostKeyChecking=no ec2-user@${EC2_HOST} '
                        docker pull ${DOCKER_IMAGE}
                        docker run -d --name ${APP_NAME}-new -p 8081:${CONTAINER_PORT} ${DOCKER_IMAGE}
                        sleep 10
                        # Validate new container
                        if curl -f http://localhost:8081/health; then
                            docker stop ${APP_NAME} || true
                            docker rm ${APP_NAME} || true
                            docker stop ${APP_NAME}-new
                            docker run -d --name ${APP_NAME} -p ${HOST_PORT}:${CONTAINER_PORT} ${DOCKER_IMAGE}
                            docker rm ${APP_NAME}-new
                        else
                            docker stop ${APP_NAME}-new
                            docker rm ${APP_NAME}-new
                            exit 1
                        fi
                    '
                """
            }
        }
    }
}
```

## Security Best Practices

1. **Use Jenkins Credentials** - Never hardcode sensitive values
2. **Restrict SSH Access** - Limit EC2 security group to Jenkins server IP
3. **Use Private Registry** - For production, use private Docker registry
4. **Scan Images** - Add security scanning stage (e.g., Trivy, Clair)
5. **Rotate Credentials** - Regularly update SSH keys and registry passwords
6. **Use IAM Roles** - For EC2, use IAM roles instead of access keys

## Additional Resources

- [Jenkins Pipeline Documentation](https://www.jenkins.io/doc/book/pipeline/)
- [Docker Documentation](https://docs.docker.com/)
- [AWS EC2 Documentation](https://docs.aws.amazon.com/ec2/)

## License

MIT
