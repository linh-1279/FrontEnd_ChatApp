import {  useState } from 'react'
import {  useNavigate } from 'react-router-dom'
import { logout } from '../auth'
import { useAppSelector, useAppDispatch } from './../../../app/hooks'
import { clearConversations } from '../../conversations/conversationSlice'
import { clearMessages } from '../../messages/messageSlice'

import EditProfileForm from './../components/EditProfileForm'
import '../auth.css'
import { logoutAccount } from '../../../services/authService'

function ProfilePage(){
    const user = useAppSelector((state) => state.auth.user)
    const dispatch = useAppDispatch()
    const navigate = useNavigate()
    const [showEditForm, setShowEditForm] = useState(false)
    const [loading, setLoading] = useState(false)
    const [error, setError] = useState('')

    async function handleLogout(){
        try { setLoading(true) 
            setError('')
            await logoutAccount()
        }
        catch(err){
            if(err instanceof Error){
                setError(err.message)
            }
        } finally{
            // luôn xoá thông tin đăng nhập và danh sách chat cũ trên máy sau khi thoát
            localStorage.removeItem('username')
            localStorage.removeItem('RE_LOGIN_CODE')
            dispatch(clearConversations())
            dispatch(clearMessages())
            dispatch(logout())
            navigate('/login')
            setLoading(false)
        }
    }

    if(!user){
        return(
            <div className="profile-page">
                <h2>Bạn chưa đăng nhập</h2>
                <button onClick={() => navigate('/login')}>
                    Đăng nhập
                </button>
            </div>
        )
    }

    return(
        <div className = "profile-page">
            <button className="profile-back-btn" onClick = {() => navigate('/chat')}>
                <span>X</span></button>

            <h1>Hồ sơ cá nhân</h1>
            {!showEditForm ?(
            <div className="profile-info">

                <div className='profile-avatar'>
                    {user.username.charAt(0).toUpperCase()}
                </div>

                <h2>{user.username}</h2>
                <div className="profile-detail">
                    <span>Tên người dùng</span>
                    <p>{user.username}</p>
                </div>
                <div className="profile-detail">
                    <span>Email</span>
                    <p>{user.email || "chưa cập nhật email"}</p>
                </div>
                 <div className="profile-detail">
                    <span>Mật khẩu</span>
                    <p>.........</p>
                </div>
                <button className="profile-edit-btn" onClick = {() => setShowEditForm(true)}>
                    Chỉnh sửa hồ sơ
                </button>

                <button className="profile-logout-btn" onClick = {handleLogout} disabled = {loading}>
                    {loading ? 'Đang đăng xuất...' : 'Đăng xuất'}
                </button>
                {error && (<p className='error-message'>{error}</p>)}
                
            </div>
            ) : (
                <div className="profile-edit-layout">
                    <div className="profile-summary">
                        <div className="profile-avatar">
                            {user.username.charAt(0).toUpperCase()}
                        </div>

                        <h2>{user.username}</h2>
                        <p className="profile-summary-subtitle">Thông tin tài khoản</p>
                        <div className="profile-detail">
                            <span>Tên người dùng</span>
                            <p>{user.username}</p>
                        </div>
                        <div className="profile-detail">
                            <span>Email</span>
                            <p>{user.email || "chưa cập nhật email"}</p>
                        </div>
                        <div className="profile-detail">
                            <span>Mật khẩu</span>
                            <p>.........</p>
                        </div>
                    </div>

                    <EditProfileForm onClose={() => setShowEditForm(false)}/>
                </div>
            )}
        </div>
    )
}
export default ProfilePage