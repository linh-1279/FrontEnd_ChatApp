import { createSlice, type PayloadAction } from "@reduxjs/toolkit";

export interface AuthUser{
    username: string
    email?: string
}

interface AuthState{
    user: AuthUser | null
    reLoginCode: string | null
    loggedIn: boolean
    checking: boolean
}

const initialState: AuthState = {
    user: null,
    reLoginCode: null,
    loggedIn: false,
    checking: true
}
const authSlice = createSlice({name: "auth", initialState,
                    reducers: {
                        login: (state, action: PayloadAction<{
                            user: AuthUser
                            reLoginCode: string }>
                        ) => {
                            state.user = action.payload.user
                            state.reLoginCode = action.payload.reLoginCode
                            state.checking = false
                            state.loggedIn = true;
                        },

                        register: (state, action) => {
                            state.user = action.payload
                            state.loggedIn = false
                            state.checking = false;
                        },

                        updateProfile: (state, action: PayloadAction<Partial<AuthUser>>) => {
                            if(state.user) {
                                state.user = {
                                    ...state.user,
                                    ...action.payload
                                }
                            }
                        },

                        setChecking: (state, action: PayloadAction<boolean>) => {
                            state.checking = action.payload;
                        },

                        logout: (state) => {
                            state.user = null;
                            state.reLoginCode = null;
                            state.loggedIn = false;
                            state.checking = false;
                        }
                    }

});

export const{login, register, updateProfile,logout,setChecking} = authSlice.actions; 
export default authSlice.reducer;