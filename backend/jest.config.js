export default {
    testEnvironment: 'node',
    verbose: true,
    transform: {}, // Support ES Modules natively in Node 18+
    setupFiles: ['./tests/setupEnv.js'],
    maxWorkers: 1
};
