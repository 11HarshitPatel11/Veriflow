const Role = require('./role.model');

exports.createRole = async (req, res) => {
    try {
        const { name, description, permissions } = req.body;
        const orgId = req.orgId;

        const role = await Role.create({ orgId, name, description, permissions });
        res.status(201).json(role);
    } catch (error) {
        if (error.code === 11000) {
            return res.status(400).json({ message: 'Role already exists in this organization' });
        }
        res.status(400).json({ message: error.message });
    }
};

exports.getRoles = async (req, res) => {
    try {
        const roles = await Role.find({ orgId: req.orgId }).sort({ createdAt: -1 });
        res.json(roles);
    } catch (error) {
        res.status(500).json({ message: error.message });
    }
};

exports.updateRole = async (req, res) => {
    try {
        const role = await Role.findOneAndUpdate(
            { _id: req.params.id, orgId: req.orgId, isSystem: false },
            req.body,
            { new: true, runValidators: true }
        );
        if (!role) return res.status(404).json({ message: 'Role not found or cannot be modified' });
        res.json(role);
    } catch (error) {
        res.status(400).json({ message: error.message });
    }
};

exports.deleteRole = async (req, res) => {
    try {
        const role = await Role.findOneAndDelete({ _id: req.params.id, orgId: req.orgId, isSystem: false });
        if (!role) return res.status(404).json({ message: 'Role not found or cannot be deleted' });
        res.json({ message: 'Role deleted successfully' });
    } catch (error) {
        res.status(500).json({ message: error.message });
    }
};
