const express = require('express');
const app = express();
const PORT = process.env.PORT || 8080;

app.use(express.json());

// Health check endpoint
app.get('/health', (req, res) => {
    res.status(200).json({ 
        status: 'healthy',
        timestamp: new Date().toISOString(),
        uptime: process.uptime()
    });
});

// Root endpoint
app.get('/', (req, res) => {
    res.json({ 
        message: 'Welcome to the Jenkins CI/CD Demo Application',
        version: '1.0.0',
        endpoints: {
            health: '/health',
            api: '/api/info'
        }
    });
});

// Sample API endpoint
app.get('/api/info', (req, res) => {
    res.json({
        application: 'Jenkins Docker Pipeline Demo',
        environment: process.env.NODE_ENV || 'production',
        nodeVersion: process.version
    });
});

app.listen(PORT, '0.0.0.0', () => {
    console.log(`Server running on port ${PORT}`);
    console.log(`Health check available at http://localhost:${PORT}/health`);
});
