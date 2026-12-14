import { useState } from 'react'
import type { SubmitEvent } from 'react'

import { useAppDispatch, useAppSelector } from '../../../app/hooks'
import { updateProfile } from '../auth'
import '../auth.css'
type EditProfileFormProps = {
    onClose: () => void
}

function EditProfileForm({ onClose }: EditProfileFormProps) {
    const user = useAppSelector((state) => state.auth.user)
    const dispatch = useAppDispatch()

    const [username, setUsername] = useState(user?.username ?? '')
    const [email, setEmail] = useState(user?.email ?? '')
    const [currentPassword, setCurrentPassword] = useState('')
    const [newPassword, setnewPassword] = useState('')
    const [comfirmPassword, setConfirmPassword] = useState('')

    const [error, setError] = useState('')

    function handleSubmit(event: SubmitEvent<HTMLFormElement>) {
        event.preventDefault()

        if (!username.trim()) {
            setError('Tên người dùng không được để trống')
            return
        }

        if(currentPassword || newPassword || comfirmPassword){
            if(!currentPassword || !newPassword || !comfirmPassword){
                setError("Vui lòng nhập đầy đủ mật khẩu")
                return
            }

            if(newPassword.length < 8){
                setError('Mật khẩu phải có ít nhất 8 ký tự');
                return;
            }
            if(!/[0-9]/.test(newPassword)){
                setError('Mật khẩu phải có ít nhất 1 số');
                return;
            }
            if(!/[A-Z]/.test(newPassword)){
                setError('Mật khẩu phải có ít nhất 1 chữ in hoa');
                return;
            }

        // kiểm tra xác nhận mật khẩu
            if(newPassword !== comfirmPassword){
                setError('Mật khẩu xác nhận không khớp');
                return;
            }
        }
        dispatch(updateProfile({
            username: username.trim(),
            email: email.trim()
        }))

        onClose()
    }

    return (
        <div className="edit-profile-form">
            <form onSubmit={handleSubmit}>
                <div className="edit-profile-heading">
                    <h2>Chỉnh sửa hồ sơ</h2>
                    <p>Cập nhật thôn tin cá nhân</p>
                </div>
            
                <div className="form-group">
                    <label>Tên người dùng</label>
                    <input
                        type="text"
                        value={username}
                        onChange={(event) => setUsername(event.target.value)}
                    />
                </div>

                <div className="form-group">
                    <label>Email</label>

                    <input
                        type="email"
                        value={email}
                        onChange={(event) => setEmail(event.target.value)}
                    />
                </div>
                <div className="password-section">
                    <h3>Thay đổi mật khẩu</h3>
                    <div className="form-group">
                        <label>Mật khẩu hiện tại</label>
                        <input
                        type="password"
                        value={currentPassword}
                        onChange={(event) => setCurrentPassword(event.target.value)}
                        autoComplete="current-password"/>       
                    </div>

                    <div className="form-group">
                        <label>Mật khẩu mới</label>
                        <input
                        type="password"
                        value={newPassword}
                        onChange={(event) => setnewPassword(event.target.value)}
                        autoComplete="new-password"/>       
                    </div>

                    <div className="form-group">
                        <label>Xác nhận mật khẩu mới</label>
                        <input
                        type="password"
                        value={comfirmPassword}
                        onChange={(event) => setConfirmPassword(event.target.value)}
                        autoComplete="new-password"/>       
                    </div>
                </div>

                {error && (
                    <p className="error-message">{error}</p>
                )}

                <div className="form-actions">
                <button type="submit">
                    Lưu thay đổi
                </button>

                <button type="button" onClick={onClose}>
                    Hủy
                </button>
            </div>
            </form>
        </div>
    )
}

export default EditProfileForm