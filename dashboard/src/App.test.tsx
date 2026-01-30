import { describe, it, expect } from 'vitest';
import { render, screen } from '@testing-library/react';
import App from './App';
import React from 'react';

describe('App Component', () => {
    it('renders the login screen by default', () => {
        render(<App />);
        // Look for typical login screen elements
        expect(screen.getByText(/Bienvenido/i)).toBeInTheDocument();
        expect(screen.getByRole('button', { name: /autenticar/i })).toBeInTheDocument();
    });
});
