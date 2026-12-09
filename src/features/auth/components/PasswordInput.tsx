import { useState } from 'react'
import type { ChangeEvent } from 'react'

type PasswordInputProps = {
    name: string
    value: string
    onChange: (event: ChangeEvent<HTMLInputElement>) => void
    placeholder?: string
}

function PasswordInput({ name, value, onChange, placeholder }: PasswordInputProps) {
    const [showPassword, setShowPassword] = useState(false)

    return (
        <div className="password-input">
            <input
                type={showPassword ? 'text' : 'password'}
                name={name}
                value={value}
                onChange={onChange}
                placeholder={placeholder}
            />

            <button type="button" className="password-toggle" onClick={() => setShowPassword(!showPassword)}>
                {showPassword ? 'Ẩn' : 'Hiện'}
            </button>
        </div>
    )
}

export default PasswordInput