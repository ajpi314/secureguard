module.exports = {
    apps: [{
        name: "secureguard-backend",
        script: "./src/index.js",
        instances: "max",
        exec_mode: "cluster",
        env: {
            NODE_ENV: "production",
            PORT: 4000
        },
        env_production: {
            NODE_ENV: "production",
            PORT: 4000
        },
        log_date_format: "YYYY-MM-DD HH:mm:ss",
        error_file: "./logs/err.log",
        out_file: "./logs/out.log",
        merge_logs: true
    }]
};
