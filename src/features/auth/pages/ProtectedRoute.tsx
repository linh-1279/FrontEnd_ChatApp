import { Navigate, Outlet } from "react-router-dom";
import { useAppSelector } from "./../../../app/hooks";

function ProtectedRoute() {
    const loggedIn = useAppSelector((state) => state.auth.loggedIn)
    const checking = useAppSelector((state) => state.auth.checking)

    if (checking) {
        return (
            <div className="auth_loading">
                <p>Đang kiểm tra đăng nhập...</p>
            </div>
        );
    }

    if (!loggedIn) {
        return <Navigate to="/login" replace />;
    }

    return <Outlet />;
}
export default ProtectedRoute;
