import React from 'react';
import { Toaster as HotToaster } from 'react-hot-toast';

/**
 * Veriflow-styled Toast container replacing generic react-hot-toast visuals.
 */
export function Toast() {
    return (
        <HotToaster
            position="bottom-right"
            toastOptions={{
                duration: 4000,
                style: {
                    background: 'var(--color-card)',
                    color: 'var(--color-ink)',
                    border: '1px solid var(--color-line)',
                    borderRadius: 'var(--radius-card, 16px)',
                    padding: '12px 16px',
                    fontSize: '14px',
                    fontFamily: '"Helvetica Neue", Helvetica, Arial, sans-serif',
                    boxShadow: '0 20px 25px -5px rgba(0, 0, 0, 0.3), 0 8px 10px -6px rgba(0, 0, 0, 0.3)',
                },
                success: {
                    iconTheme: {
                        primary: 'var(--color-brand)',
                        secondary: '#FFFFFF',
                    },
                },
                error: {
                    iconTheme: {
                        primary: 'var(--color-coral)',
                        secondary: '#FFFFFF',
                    },
                },
            }}
        />
    );
}

export default Toast;
