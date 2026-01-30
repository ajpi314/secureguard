
import fetch from 'node-fetch';

const login = async () => {
    try {
        const res = await fetch('http://localhost:4000/api/auth/login', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
                email: 'superadmin@secureguard.local',
                password: 'SuperPassword123!'
            })
        });
        const text = await res.text();
        console.log('Status:', res.status);
        try {
            const data = JSON.parse(text);
            console.log('Body:', data);
        } catch (e) {
            console.log('Body Text:', text);
        }
    } catch (e) {
        console.error(e);
    }
};

login();
