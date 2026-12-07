import { useEffect, useRe } from 'react-router-dom'
import { Route, Routes, Navigate } from 'react-router-dom'
import LoginPage from './features/auth/pages/LoginPage'
import RegisterPage from './features/auth/pages/RegisterPage'
import ChatPage from './pages/ChatPage'
import ProtectedRoute from './features/auth/pages/ProtectedRoute'
import ProfilePage from './features/auth/pages/ProfilePage
import {  useAppDispatch } from './app/hooks'
import {  login, logout } from './features/auth/authSlice'
import {  reLoginAccount } from './services/authService'
import { useRef } from 'react'

function App() {
    const dispatch = useAppDispatch()
    const started = useRef(false)

    useEffect(() => {
        // hạn chế gọi RE_LOGIN 1 lần 
        if (started.current) {return}
        started.current = true
        async function checkLogin() {
            const username = localStorage.getItem('username')
            const code = localStorage.getItem('RE_LOGIN_CODE')
            if(!username || !code){
                dispatch(logout())
                return
            }
            try{
                const response = await reLoginAccount(username, code)
                // lưu mã mới từ server trả về
                localStorage.setItem('RE_LOGIN_CODE', response.RE_LOGIN_CODE)
                dispatch(login({ user: { username }, reLoginCode: response.RE_LOGIN_CODE }))
            } catch (err) {
                localStorage.removeItem('username')
                localStorage.removeItem('RE_LOGIN_CODE')
                dispatch(logout())
            }
        }
        checkLogin()
    }, [dispatch])

    return (
    <Routes>
        <Route path="/login" element={<LoginPage />} />
        <Route path="/register" element={<RegisterPage />} />
        <Route element={<ProtectedRoute />}>
            <Route path="/profile" element={<ProfilePage />} />
            <Route path="/chat" element={<ChatPage />} />
        </Route>
        <Route path="*" element={<Navigate to="/login" />} />
    </Routes>
    )
}

export default App