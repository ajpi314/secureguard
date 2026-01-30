
import fetch from 'node-fetch';

const login = async () => {
    try {
        const response = await fetch('http://localhost:4000/api/auth/login', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
                email: 'root@secureguard.local',
                password: 'uGnZGxGG@mxpti2NBb'
            })
        });

        const data = await response.json();
        console.log('STATUS:', response.status);
        if (response.ok) {
            console.log('LOGIN_SUCCESS');
            console.log('TOKEN:', data.token ? 'PRESENT' : 'MISSING');
        } else {
            console.log('LOGIN_FAILED');
            console.log('ERROR:', JSON.stringify(data));
        }
    } catch (err) {
        console.error('REQUEST_ERROR:', err);
    }
};

login();
