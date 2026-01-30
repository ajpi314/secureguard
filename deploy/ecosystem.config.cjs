module.exports = {
    apps: [{
        name: "secureguard-api",
        script: "./src/index.js",
        cwd: "/var/www/secureguard/backend",
        instances: "max",
        exec_mode: "cluster",
        env: {
            NODE_ENV: "production",
            PORT: 4000
        }
    }]
};
