const admin = require('firebase-admin');
const functions = require('firebase-functions');

// Import all security monitoring functions
const securityMonitoring = require('./security-monitoring');

// Export all functions
module.exports = {
  ...securityMonitoring
};
