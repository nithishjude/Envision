import twilio from 'twilio';

// Initialize Twilio client
const client = twilio(
  process.env.TWILIO_ACCOUNT_SID,
  process.env.TWILIO_AUTH_TOKEN
);

const sendSMSAlert = async (phoneNumber, message) => {
  try {
    // In development, we'll simulate SMS sending
    if (process.env.NODE_ENV === 'development') {
      console.log(`📱 SMS Alert Sent to ${phoneNumber}:`);
      console.log(`   Message: ${message}`);
      console.log(`   Timestamp: ${new Date().toISOString()}`);
      
      // Simulate network delay
      await new Promise(resolve => setTimeout(resolve, 500));
      
      return {
        sid: `SM${Date.now()}`,
        status: 'sent',
        to: phoneNumber,
        body: message
      };
    }
    
    // Production SMS sending with Twilio
    const result = await client.messages.create({
      body: message,
      from: process.env.TWILIO_PHONE_NUMBER,
      to: phoneNumber
    });
    
    console.log(`SMS sent successfully: ${result.sid}`);
    return result;
    
  } catch (error) {
    console.error('SMS sending failed:', error);
    throw error;
  }
};

const sendBulkSMSAlerts = async (recipients) => {
  const results = [];
  
  for (const recipient of recipients) {
    try {
      const result = await sendSMSAlert(recipient.phone, recipient.message);
      results.push({
        phone: recipient.phone,
        status: 'sent',
        messageId: result.sid
      });
    } catch (error) {
      results.push({
        phone: recipient.phone,
        status: 'failed',
        error: error.message
      });
    }
  }
  
  return results;
};

const formatEmergencyMessage = (bloodType, hospitalName, patientName, distance) => {
  return `🚨 URGENT: ${bloodType} blood needed at ${hospitalName}. Patient: ${patientName}. You are ${distance}m away. Reply YES to help save a life. BloodLink`;
};

const formatStockAlertMessage = (bloodType, bloodBankName) => {
  return `📢 STOCK ALERT: ${bloodType} blood is critically low at ${bloodBankName}. Consider donating to help maintain emergency supplies. BloodLink`;
};

export {
  sendSMSAlert,
  sendBulkSMSAlerts,
  formatEmergencyMessage,
  formatStockAlertMessage
};
