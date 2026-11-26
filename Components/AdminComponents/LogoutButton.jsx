'use client'
import { useState } from 'react'
import axios from 'axios'
import { useRouter } from 'next/navigation'
import { toast } from 'react-toastify'

/**
 * Logs the admin out (clears the session cookie on the server) and returns to the login page.
 * Pass `className` for styling and `children` for the button content.
 */
const LogoutButton = ({ className = '', children = 'Logout' }) => {
    const router = useRouter();
    const [loggingOut, setLoggingOut] = useState(false);

    const handleLogout = async () => {
        if (loggingOut) return;
        setLoggingOut(true);
        try {
            await axios.post('/api/auth/logout');
            toast.success("Logged out successfully");
            router.replace('/admin/login');
            router.refresh();
        } catch {
            toast.error("Logout failed. Please try again.");
            setLoggingOut(false);
        }
    };

    return (
        <button
            type="button"
            onClick={handleLogout}
            disabled={loggingOut}
            aria-label="Log out"
            className={`${className} cursor-pointer disabled:opacity-60 disabled:cursor-wait`}
        >
            {children}
        </button>
    );
};

export default LogoutButton;
