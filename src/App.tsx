import { useEffect, useRef  } from 'react'
import { Route, Routes, Navigate } from 'react-router-dom'
import LoginPage from './features/auth/pages/LoginPage'
import RegisterPage from './features/auth/pages/RegisterPage'
import ChatPage from './pages/ChatPage'
import ProtectedRoute from './features/auth/pages/ProtectedRoute'
import ProfilePage from './features/auth/pages/ProfilePage'
import {  useAppDispatch } from './app/hooks'
import {  login, logout } from './auth/authSlice'
import { clearConversations } from './features/conversations/conversationSlice'
import { syncAccountConversations } from './features/conversations/conversationStorage'
import { clearMessages } from './features/messages/messageSlice'
import {  reLoginAccount } from './services/authService'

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
                dispatch(clearConversations())
                dispatch(clearMessages())
                dispatch(logout())
                return
            }
            try{
                const response = await reLoginAccount(username, code)
                // lưu mã mới từ server trả về
                localStorage.setItem('RE_LOGIN_CODE', response.RE_LOGIN_CODE)

                // Lấy ngay danh sách chat riêng của tài khoản từ GET_USER_LIST khi khôi phục phiên đăng nhập
                dispatch(clearConversations())
                dispatch(clearMessages())
                await syncAccountConversations(dispatch, username)

                dispatch(login({ user: { username }, reLoginCode: response.RE_LOGIN_CODE }))
            } catch (err) {
                localStorage.removeItem('username')
                localStorage.removeItem('RE_LOGIN_CODE')
                dispatch(clearConversations())
                dispatch(clearMessages())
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