import { useEffect, useState } from "react";
import { Navigate, Outlet, useLocation } from "react-router-dom";
import { authApi } from "../lib/api";

// The admin session is an httpOnly cookie the browser script cannot read,
// so ask the server whether we are signed in before showing an admin page.
const ProtectedRoute = () => {
    const location = useLocation();
    const [status, setStatus] = useState("checking"); // checking | ok | denied

    useEffect(() => {
        let active = true;
        authApi
            .me()
            .then(() => active && setStatus("ok"))
            .catch(() => active && setStatus("denied"));
        return () => {
            active = false;
        };
    }, [location.pathname]);

    if (status === "checking") {
        return (
            <div className="flex min-h-screen items-center justify-center bg-[#0b0f10]">
                <div className="h-10 w-10 animate-spin rounded-full border-2 border-white/10 border-t-[#ffd21c]" />
            </div>
        );
    }

    if (status === "denied") {
        return <Navigate to="/admin" replace state={{ from: location }} />;
    }

    return <Outlet />;
};

export default ProtectedRoute;
