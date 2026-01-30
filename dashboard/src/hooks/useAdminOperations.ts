import { useState, useCallback } from 'react';
import { apiPost, apiDelete, apiPut, USE_MOCKS } from '../services/api';
import { User, CompanyPolicyConfig, CompanySchedule, ToastType, DestinationEntry } from '../types';

export const useAdminOperations = (
    currentOrgId: string,
    addToast: (msg: string, type: ToastType) => void,
    refreshData: () => void
) => {

    // User Management
    const createUser = useCallback(async (userData: any) => {
        try {
            if (USE_MOCKS) {
                // Mock behavior
                addToast("Usuario creado (Mock)", 'success');
            } else {
                await apiPost(`/api/users`, { ...userData, companyId: currentOrgId });
                addToast("Usuario creado exitosamente", 'success');
            }
            refreshData();
        } catch (err: any) {
            addToast(err.message || "Error al crear usuario", 'error');
        }
    }, [currentOrgId, addToast, refreshData]);

    const deleteUser = useCallback(async (userId: string) => {
        if (!window.confirm("¿Seguro que deseas eliminar este usuario?")) return;
        try {
            if (USE_MOCKS) {
                addToast("Usuario eliminado (Mock)", 'info');
            } else {
                await apiDelete(`/api/users/${userId}`);
                addToast("Usuario eliminado", 'info');
            }
            refreshData();
        } catch (err: any) {
            addToast("Error al eliminar usuario", 'error');
        }
    }, [addToast, refreshData]);

    // Company Management
    const saveCompany = useCallback(async (companyData: any) => {
        try {
            if (USE_MOCKS) {
                addToast("Compañía actualizada (Mock)", 'success');
            } else {
                await apiPost(`/api/companies`, companyData);
                addToast("Compañía actualizada", 'success');
            }
            refreshData(); // To update org list name if changed
        } catch (err: any) {
            addToast("Error actualizando compañía", 'error');
        }
    }, [addToast, refreshData]);

    const rotateCompanyKey = useCallback(async (companyId: string) => {
        try {
            if (USE_MOCKS) {
                return "sk_live_mock_new_key_" + Date.now();
            }
            const resp = await apiPost(`/api/companies/${companyId}/api-key`, {});
            return resp.apiKey;
        } catch (err: any) {
            addToast("Error rotando API Key", 'error');
            return null;
        }
    }, [addToast]);

    // Policies & Schedule
    const updatePolicyConfig = useCallback(async (config: CompanyPolicyConfig) => {
        try {
            if (!USE_MOCKS) {
                await apiPut(`/api/company-policies/${encodeURIComponent(currentOrgId)}`, config);
            }
            addToast("Políticas actualizadas", 'success');
            refreshData();
        } catch (err: any) {
            addToast("Error guardando políticas", 'error');
        }
    }, [currentOrgId, addToast, refreshData]);

    const updateCompanySchedule = useCallback(async (schedule: CompanySchedule) => {
        try {
            if (!USE_MOCKS) {
                await apiPut(`/api/companies/${currentOrgId}/schedule`, schedule);
            }
            addToast("Horario actualizado", 'success');
            refreshData();
        } catch (err: any) {
            addToast("Error guardando horario", 'error');
        }
    }, [currentOrgId, addToast, refreshData]);

    // Destinations
    const updateDestination = useCallback(async (destination: string, trustLevel: string, category: string) => {
        try {
            if (!USE_MOCKS) {
                await apiPost(`/api/destinations/${encodeURIComponent(destination)}`, { companyId: currentOrgId, trustLevel, category });
            }
            addToast("Destino actualizado", 'success');
            // Optimistic update or refresh?
            // For simplicity, just toast. Refresh might be heavy.
        } catch (err: any) {
            addToast("Error actualizando destino", 'error');
        }
    }, [currentOrgId, addToast]);

    const reloadDestinations = useCallback(async () => {
        // This is mainly for the parent to trigger a fetch. 
        // Logic handled in useSecuritySystem or parent effect usually, 
        // but here we might just trigger the main refresh if destinations are part of it?
        // Destinations were separate in useSecuritySystem? No, they were in App.tsx useEffect.
        refreshData();
    }, [refreshData]);

    const updateReportConfig = useCallback(async (frequency: string, recipients: string) => {
        try {
            if (!USE_MOCKS) {
                await apiPut(`/api/companies/${currentOrgId}/reports`, { frequency, recipients });
            }
            addToast("Configuración de reportes guardada", 'success');
            refreshData();
        } catch (err: any) {
            addToast("Error guardando reportes", 'error');
        }
    }, [currentOrgId, addToast, refreshData]);

    const addAlertRecipients = useCallback(async (emails: string[]) => {
        try {
            if (!USE_MOCKS) {
                await apiPost(`/api/companies/${currentOrgId}/alert-recipients`, { emails });
            }
            addToast("Destinatarios agregados", 'success');
            refreshData();
        } catch (err: any) {
            addToast("Error agregando destinatarios", 'error');
        }
    }, [currentOrgId, addToast, refreshData]);

    const removeAlertRecipient = useCallback(async (email: string) => {
        try {
            if (!USE_MOCKS) {
                await apiDelete(`/api/companies/${currentOrgId}/alert-recipients/${encodeURIComponent(email)}`);
            }
            addToast("Destinatario eliminado", 'info');
            refreshData();
        } catch (err: any) {
            addToast("Error eliminando destinatario", 'error');
        }
    }, [currentOrgId, addToast, refreshData]);

    const testWebhook = useCallback(async (companyId: string) => {
        try {
            if (USE_MOCKS) {
                addToast("Webhook test successful (Mock)", 'success');
                return true;
            }
            await apiPost(`/api/companies/${encodeURIComponent(companyId)}/webhook-test`, {});
            addToast("Webhook test successful", 'success');
            return true;
        } catch (err: any) {
            addToast("Error testing webhook", 'error');
            console.error(err);
            throw err;
        }
    }, [addToast]);

    return {
        createUser,
        deleteUser,
        saveCompany,
        rotateCompanyKey,
        updatePolicyConfig,
        updateCompanySchedule,
        updateReportConfig,
        updateDestination,
        reloadDestinations,
        addAlertRecipients,
        removeAlertRecipient,
        testWebhook
    };
};
