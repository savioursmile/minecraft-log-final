/**
 * Checks if the member has the admin role defined in ADMIN_ROLE_ID env var.
 * Returns true (and sends a denial reply) if access should be denied.
 */
async function denyIfNoAccess(interactionOrMessage) {
 const isInteraction = !!interactionOrMessage.editReply;
 const member = interactionOrMessage.member;
 const adminRoleId = process.env.ADMIN_ROLE_ID;

 const hasAccess = adminRoleId
 ? member.roles.cache.has(adminRoleId)
 : member.permissions.has('Administrator');

 if (!hasAccess) {
 const msg = { content: 'You do not have permission to use this command!' };
 if (isInteraction) {
 if (interactionOrMessage.deferred) await interactionOrMessage.editReply(msg);
 else await interactionOrMessage.reply({ ...msg, ephemeral: true });
 } else {
 await interactionOrMessage.reply(msg.content);
 }
 return true;
 }

 return false;
}

module.exports = { denyIfNoAccess };