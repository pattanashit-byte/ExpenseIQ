const isProduction = () => process.env.NODE_ENV === 'production';

const sendViaTwilio = async (to, body) => {
  const sid = process.env.TWILIO_ACCOUNT_SID;
  const authToken = process.env.TWILIO_AUTH_TOKEN;
  const from = process.env.TWILIO_PHONE_NUMBER;

  const url = `https://api.twilio.com/2010-04-01/Accounts/${sid}/Messages.json`;
  const credentials = Buffer.from(`${sid}:${authToken}`).toString('base64');

  const formBody = new URLSearchParams({ To: to, From: from, Body: body });
  const response = await fetch(url, {
    method: 'POST',
    headers: {
      Authorization: `Basic ${credentials}`,
      'Content-Type': 'application/x-www-form-urlencoded',
    },
    body: formBody.toString(),
  });

  if (!response.ok) {
    const errText = await response.text();
    throw new Error(`Twilio SMS delivery failed (${response.status}): ${errText}`);
  }

  return { delivered: true, provider: 'twilio' };
};

const sendViaMsg91 = async (to, otp) => {
  const authKey = process.env.MSG91_AUTH_KEY;
  const templateId = process.env.MSG91_TEMPLATE_ID;
  const mobile = to.replace(/^\+/, '');

  const response = await fetch('https://control.msg91.com/api/v5/otp', {
    method: 'POST',
    headers: {
      authkey: authKey,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      template_id: templateId,
      mobile,
      otp,
    }),
  });

  if (!response.ok) {
    const errText = await response.text();
    throw new Error(`MSG91 SMS delivery failed (${response.status}): ${errText}`);
  }

  return { delivered: true, provider: 'msg91' };
};

const sendOtpNotification = async ({ channel, target, otp, purpose }) => {
  const message = `Your ExpenseIQ verification code is ${otp}. It expires in 5 minutes. Never share this code.`;

  if (channel === 'sms') {
    if (
      process.env.TWILIO_ACCOUNT_SID &&
      process.env.TWILIO_AUTH_TOKEN &&
      process.env.TWILIO_PHONE_NUMBER
    ) {
      return sendViaTwilio(target, message);
    }

    if (process.env.MSG91_AUTH_KEY && process.env.MSG91_TEMPLATE_ID) {
      return sendViaMsg91(target, otp);
    }
  }

  // Strictly separated development/test fallback — never active in production
  if (!isProduction()) {
    if (process.env.NODE_ENV !== 'test') {
      console.log(
        `[DEV-ONLY OTP] channel=${channel} purpose=${purpose} target=${target} code=${otp} (valid 5m)`
      );
    }
    return { delivered: true, provider: 'dev_console' };
  }

  throw new Error(
    'SMS/Email provider is not configured for production OTP delivery'
  );
};

module.exports = {
  sendOtpNotification,
};
