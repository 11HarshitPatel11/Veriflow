import useAuthStore from '../store/authStore';

export const useActiveOrg = () => {
    const { user, orgId } = useAuthStore();

    const activeOrgId = orgId ? orgId.toString() : null;

    const org = user?.organizations?.find((o) => {
        const id = (o.orgId?._id || o.orgId)?.toString();
        return Boolean(id && activeOrgId && id === activeOrgId);
    }) || null;

    const role = org?.role || (user?.role === 'ADMIN' ? 'ADMIN' : null);
    const orgName = org?.orgId?.name || org?.name || 'Organization';
    const isAdmin = role === 'ADMIN' || user?.role === 'ADMIN';

    const hasRole = (...roles) => {
        const flatRoles = roles.flat();
        if (isAdmin) return true;
        return role ? flatRoles.includes(role) : false;
    };

    return {
        orgId: activeOrgId,
        org,
        role,
        orgName,
        isAdmin: Boolean(isAdmin),
        hasRole
    };
};

export default useActiveOrg;
