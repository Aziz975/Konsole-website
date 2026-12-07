
import { API_BASE_URL } from "../lib/apiConfig";

const API_URL = `${API_BASE_URL}/auth`;

async function apiRequest(endpoint, options = {}) {
    const response = await fetch(`${API_URL}${endpoint}`, {
        ...options,
        credentials: "include",
        headers: {
            ...(options.body
                ? { "Content-Type": "application/json" }
                : {}),
            ...options.headers
        }
    });

    const data = await response.json();

    if (!response.ok) {
        throw new Error(data.message || "Something went wrong");
    }

    return data;
}

export const loginAdmin = (email, password) => {
    return apiRequest("/login", {
        method: "POST",
        body: JSON.stringify({ email, password })
    });
};

export const logoutAdmin = () => {
    return apiRequest("/logout", {
        method: "POST"
    });
};

export const getAdminProfile = () => {
    return apiRequest("/profile");
};

export const updatePassword = (currentPassword, newPassword) => {
    return apiRequest("/change-password", {
        method: "PUT",
        body: JSON.stringify({
            currentPassword,
            newPassword
        })
    });
};
