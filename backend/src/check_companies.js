
import { dbAll } from './config/db.js';

const checkCompanies = async () => {
    try {
        console.log('Fetching all companies...');
        const companies = await dbAll('SELECT * FROM companies');
        console.log(JSON.stringify(companies, null, 2));
    } catch (err) {
        console.error('ERROR:', err);
    }
};

checkCompanies();
