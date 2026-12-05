import React from 'react';
import { ErrorState } from '../ui';

export class RouteErrorBoundary extends React.Component {
    constructor(props) {
        super(props);
        this.state = { hasError: false, errorMessage: '' };
    }

    static getDerivedStateFromError(error) {
        return {
            hasError: true,
            errorMessage:
                error?.message || 'A page module failed to load. Please retry.',
        };
    }

    handleRetry = () => {
        this.setState({ hasError: false, errorMessage: '' });
        if (this.props.onRetry) {
            this.props.onRetry();
        } else if (typeof window !== 'undefined') {
            window.location.reload();
        }
    };

    render() {
        if (this.state.hasError) {
            return (
                <div className="max-w-2xl mx-auto py-12 px-4">
                    <ErrorState
                        title="Unable to load view"
                        message={this.state.errorMessage}
                        onRetry={this.handleRetry}
                    />
                </div>
            );
        }
        return this.props.children;
    }
}

export default RouteErrorBoundary;
