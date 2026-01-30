
import { spawn } from 'child_process';
import chalk from 'chalk'; // Assuming chalk or just use ANSI codes

const runCommand = (name, command, args) => {
    return new Promise((resolve, reject) => {
        console.log(`\n🔹 Running ${name}...`);
        const start = Date.now();

        const proc = spawn(command, args, { stdio: 'inherit', shell: true });

        proc.on('close', (code) => {
            const duration = ((Date.now() - start) / 1000).toFixed(2);
            if (code === 0) {
                console.log(`✅ ${name} PASSED (${duration}s)`);
                resolve();
            } else {
                console.error(`❌ ${name} FAILED (Exit Code: ${code})`);
                reject(new Error(`${name} failed`));
            }
        });
    });
};

const main = async () => {
    console.log('🚀 STARTING FULL SYSTEM VERIFICATION\n');
    const startObj = Date.now();

    try {
        // 1. Unit & Integration Tests (Jest)
        await runCommand('Unit & Integration Tests', 'npm', ['test']);

        // 2. Multi-Tenant Verify (Isolation)
        await runCommand('Multi-Tenant Isolation Verify', 'node', ['verify_multitenant_roles.js']);

        // 3. Database Stress Test
        await runCommand('Database Stress Test', 'node', ['stress_test_db.js']);

        // 4. Production Simulation (Headers & Config)
        await runCommand('Production Simulation', 'node', ['verify_production_simulation.js']);

        // 5. Health Monitor Check
        await runCommand('Health Monitor Self-Check', 'node', ['monitor.js']);

        console.log('\n✨✨✨ ALL SYSTEMS GO! ✨✨✨');
        console.log(`Total Verification Time: ${((Date.now() - startObj) / 1000).toFixed(2)}s`);
        process.exit(0);
    } catch (err) {
        console.error('\n💥 SYSTEM VERIFICATION FAILED');
        process.exit(1);
    }
};

main();
