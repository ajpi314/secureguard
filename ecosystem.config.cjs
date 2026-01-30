const path = require('path');

module.exports = {
    apps: [{
        name: 'SecureGuard-Backend',
        script: './src/index.js',
        cwd: './backend',
        instances: 1,
        autorestart: true,
        watch: false,
        max_memory_restart: '1G',
        env_production: {
            NODE_ENV: 'production',
            PORT: 4000,
            // Default paths assuming standard structure
            // Adjust these in the script or .env if needed
        },
        error_file: '../logs/pm2-error.log',
        out_file: '../logs/pm2-out.log',
        time: true
    }]
};
