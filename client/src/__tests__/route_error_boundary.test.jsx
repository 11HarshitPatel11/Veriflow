import React from 'react';
import { renderToString } from 'react-dom/server';
import { describe, it, expect } from 'vitest';
import { RouteErrorBoundary } from '../components/common/RouteErrorBoundary';

describe('Polish STEP 3: RouteErrorBoundary', () => {
    it('renders children when there is no error and renders ErrorState when getDerivedStateFromError triggers', () => {
        const okHtml = renderToString(
            <RouteErrorBoundary>
                <div>Healthy Route</div>
            </RouteErrorBoundary>
        );
        expect(okHtml).toContain('Healthy Route');

        const derived = RouteErrorBoundary.getDerivedStateFromError(
            new Error('Loading chunk 42 failed')
        );
        expect(derived).toEqual({
            hasError: true,
            errorMessage: 'Loading chunk 42 failed',
        });

        const boundary = new RouteErrorBoundary({ children: null });
        boundary.state = derived;
        const errHtml = renderToString(boundary.render());
        expect(errHtml).toContain('Unable to load view');
        expect(errHtml).toContain('Loading chunk 42 failed');
    });
});
