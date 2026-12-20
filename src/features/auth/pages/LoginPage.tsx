
import { useState } from 'react'
import type { SubmitEvent } from 'react'
import {  Link, Navigate } from 'react-router-dom'

import { useAppDispatch, useAppSelector } from './.././../../app/hooks'
import { login } from '../auth'
import { clearConversations } from '../../conversations/conversationSlice'
import { syncAccountConversations } from '../../conversations/conversationStorage'
import { clearMessages } from '../../messages/messageSlice'
import { loginAccount } from './../../../services/authService'

import AuthLayout from './../../../components/AuthLayout'
import PasswordInput from './../../../components/PasswordInput'
import '../auth.css'

function LoginPage() {
    const [username, setUsername] = useState('')
    const [password, setPassword] = useState('')
    const [error, setError] = useState('')
    const [loading, setLoading] = useState(false);
    
    const dispatch = useAppDispatch()

    const { loggedIn, checking } = useAppSelector((state) => state.auth)
   
        if (checking) {
            return <p>Đang kiểm tra đăng nhập...</p>
        }
        if (loggedIn) {
            return <Navigate to= '/chat' replace />
        }
    
    // Xử lý khi người dùng nhấn nút đăng nhập
    async function handleLogin(e: SubmitEvent) {
        e.preventDefault() 

        if (!username.trim() || !password.trim()) {
            setError('Vui lòng nhập đầy đủ thông tin')
            return
        }

        try{
            setLoading(true);
            setError('')
            const trimmedUser = username.trim()
            const response = await loginAccount(trimmedUser, password);

            // lưu thông tin đăng nhập
            localStorage.setItem('username', trimmedUser)
            localStorage.setItem('RE_LOGIN_CODE', response.RE_LOGIN_CODE)

            // Dọn danh sách của tài khoản cũ và lấy ngay danh sách chat riêng bằng GET_USER_LIST khi đăng nhập
            dispatch(clearConversations())
            dispatch(clearMessages())
            await syncAccountConversations(dispatch, trimmedUser)

            // Cập nhật Redux
            dispatch(login({ user: { username: trimmedUser },
            reLoginCode: response.RE_LOGIN_CODE}))
        }
    catch(err){
        if(err instanceof Error){
            setError(err.message);
        }
        else {
            setError('Đăng nhập không thành công');
        }
    } 
    finally{
        setLoading(false);
    }
}

    return (
        <AuthLayout>
            <div className="auth-form">
                <h2>Welcome!</h2>

                <p className="auth-subtitle">
                    Đăng nhập để tiếp tục
                </p>

                <form onSubmit={handleLogin}>
                    <div className="form-group">
                        <label htmlFor="username">Tên người dùng</label>

                        <input
                            id="username"
                            type="text"
                            value={username}
                            onChange={(e) => setUsername(e.target.value)}
                            placeholder="Nhập tên người dùng"
                        />
                    </div>

                    <div className="form-group">
                        <label htmlFor="password">Mật khẩu</label>

                        <PasswordInput
                            name="password"
                            value={password}
                            onChange={(e) => setPassword(e.target.value)}
                            placeholder="Nhập mật khẩu"
                        />
                    </div>

                    {error && (
                        <p className="error-message">{error}</p>
                    )}

                    <button type="submit" className="btn btn-primary" disabled={loading}>
                        {loading ? 'Đang đăng nhập...' : 'Đăng nhập'}
                    </button>
                </form>

                <p className="auth-switch">
                    Chưa có tài khoản?{' '}
                    <Link to="/register">Đăng ký</Link>
                </p>
            </div>
        </AuthLayout>
    )
}

export default LoginPage
