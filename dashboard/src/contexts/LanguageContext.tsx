import { createContext } from 'react';
import { Language } from '../types';
import { TRANSLATIONS } from '../constants/translations';

export const LanguageContext = createContext<{
    language: Language;
    setLanguage: (l: Language) => void;
    t: (k: string) => string
}>({
    language: 'es',
    setLanguage: () => { },
    t: () => ''
});
