
import fetch from 'node-fetch';

const BASE_URL = 'http://localhost:4000/api';
const CREDENTIALS = {
    email: 'employee@secureguard.local',
    password: 'EmployeePassword123!'
};

const getToken = async () => {
    const loginRes = await fetch(`${BASE_URL}/auth/login`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(CREDENTIALS)
    });

    const loginData = await loginRes.json();
    if (loginData.token) {
        console.log('TOKEN_START');
        console.log(loginData.token);
        console.log('TOKEN_END');
    } else {
        console.error('FAILED TO GET TOKEN');
    }
};

getToken();
