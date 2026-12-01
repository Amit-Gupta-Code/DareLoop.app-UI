import { useAuthStore } from "../store/authStore";
import { refreshAccessToken } from "../api/client";

export const isJwtString = (token: string) => {
    return token.split(".").length === 3;
};

export const isTokenExpired = (token: string) => {
    try {
        const { exp } = JSON.parse(atob(token.split(".")[1]));
        return Date.now() >= exp * 1000;
    } catch { return true; }
};

/**
 * On app start: an expired access token is refreshed (the backend accepts it for
 * up to 14 days). Only when that fails is the user signed out.
 */
export const useTokenExpiry = () => {
    const token = localStorage.getItem("access_token");
    if (!token || !isTokenExpired(token)) return;

    void refreshAccessToken().then((fresh) => {
        if (!fresh) {
            localStorage.removeItem("access_token");
            useAuthStore.getState().logout();
        }
    });
};