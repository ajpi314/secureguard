
import { MockBackendService } from './src/services/mockBackend';

async function testLogin() {
    try {
        console.log('Testing login with admin@techsolutions.com / admin123');
        const result = await MockBackendService.login('admin@techsolutions.com', 'admin123');
        console.log('Login successful:', result);
    } catch (e) {
        console.error('Login failed:', e);
    }
}

testLogin();
