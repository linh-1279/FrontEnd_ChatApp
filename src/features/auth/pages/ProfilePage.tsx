import { useState } from 'react'
import {  useNavigate } from 'react-router-dom'
import { logout } from '../auth'
import { useAppSelector, useAppDispatch } from './../../../app/hooks'

import EditProfileForm from './../components/EditProfileForm'
import '../../auth/auth.css'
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
            // luôn xoá thông tin đăng nhập trên máy sau khi thoát
            localStorage.removeItem('username')
            localStorage.removeItem('RE_LOGIN_CODE')
            dispatch(logout())
            navigate('/login')
            setLoading(false)
        }
    }

    if(!user){
        return(
            <div>
                <h2>Bạn chưa đăng nhập</h2>
                <button onClick={() => navigate('/login')}>
                    Đăng nhập
                </button>
            </div>
        )
    }

    return(
        <div className = 'profile-page'>
            <h1>Hồ sơ cá nhân</h1>
            <div className='profile-info'>

                <div className='profile-avatar'>
                    {user.username.charAt(0).toUpperCase()}
                </div>

                <h2>{user.username}</h2>
                    {user.email && (<p>Email: {user.email}</p>)}
                <button onClick = {() => setShowEditForm(true)}>
                    Chỉnh sửa hồ sơ
                </button>
                <button onClick = {() => navigate('/chat')}> Quay lại trò chuyện</button>

                <button onClick = {handleLogout} disabled = {loading}>
                    {loading ? 'Đang đăng xuất...' : 'Đăng xuất'}
                </button>
                {error && (<p className='error-message'>{error}</p>)}
                
            </div>

            {showEditForm && (<EditProfileForm onClose={()=> setShowEditForm(false)}/>)}
        </div>
    )
}
export default ProfilePage