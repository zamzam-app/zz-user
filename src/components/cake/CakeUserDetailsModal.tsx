'use client';

import { useState, useCallback } from 'react';
import { Input, message } from 'antd';
import { CloseOutlined } from '@ant-design/icons';
import type { Dayjs } from 'dayjs';
import dayjs from 'dayjs';
import { DateWheelPicker } from '@/components/common/DateWheelPicker';
import { OtpStep } from '@/components/review/OtpStep';
import { authApi } from '@/lib/services/api/auth.api';
import { normalizeToE164IndianPhone } from '@/lib/utils/phone';

const CAKE_USER_DETAILS_STORAGE_KEY = 'cakeUserDetails';

export interface StoredCakeUserDetails {
  phone: string;
  dob: string | null;
  gender: string;
}

export function loadStoredCakeUserDetails(): Partial<StoredCakeUserDetails> {
  if (typeof window === 'undefined') return {};
  try {
    const raw = localStorage.getItem(CAKE_USER_DETAILS_STORAGE_KEY);
    if (!raw) return {};
    return JSON.parse(raw) as Partial<StoredCakeUserDetails>;
  } catch {
    return {};
  }
}

function saveStoredDetails(details: StoredCakeUserDetails) {
  if (typeof window === 'undefined') return;
  try {
    localStorage.setItem(
      CAKE_USER_DETAILS_STORAGE_KEY,
      JSON.stringify(details)
    );
  } catch {
    // ignore
  }
}

interface CakeUserDetailsModalProps {
  isOpen: boolean;
  onClose: () => void;
  onConfirm: () => void;
}

const GENDER_OPTIONS = [
  { value: 'male', label: 'Male' },
  { value: 'female', label: 'Female' },
] as const;

function isValidPastDate(d: Dayjs | null): boolean {
  if (!d || !d.isValid()) return false;
  const today = dayjs().startOf('day');
  return d.isBefore(today);
}

function isValidPhone(value: string): boolean {
  const digits = value.replace(/\D/g, '');
  return digits.length === 10 && /^[6-9]\d{9}$/.test(digits);
}

function getApiErrorInfo(error: unknown): {
  status?: number;
  message?: string;
} {
  if (error == null || typeof error !== 'object') return {};
  return {
    status:
      'status' in error ? (error as { status?: number }).status : undefined,
    message:
      'message' in error
        ? String((error as { message?: string }).message)
        : undefined,
  };
}

function toDobIso(dob: Dayjs | null): string | undefined {
  if (!dob?.isValid()) return undefined;
  return dob.format('YYYY-MM-DD');
}

function getInitialFormState(): {
  number: string;
  dob: Dayjs | null;
  gender: string;
} {
  const stored = loadStoredCakeUserDetails();
  return {
    number: stored.phone ?? '',
    dob:
      stored.dob && dayjs(stored.dob).isValid()
        ? dayjs(stored.dob)
        : dayjs().startOf('day'),
    gender: stored.gender ?? '',
  };
}

export const CakeUserDetailsModal = ({
  isOpen,
  onClose,
  onConfirm,
}: CakeUserDetailsModalProps) => {
  const [form, setForm] = useState(getInitialFormState);
  const [otpModalOpen, setOtpModalOpen] = useState(false);
  const [otp, setOtp] = useState('');
  const [requestingOtp, setRequestingOtp] = useState(false);
  const [resendingOtp, setResendingOtp] = useState(false);
  const [verifyingOtp, setVerifyingOtp] = useState(false);
  const { number, dob, gender } = form;
  const setNumber = useCallback(
    (value: string) => setForm((f) => ({ ...f, number: value })),
    []
  );
  const setDob = useCallback(
    (value: Dayjs | null) => setForm((f) => ({ ...f, dob: value })),
    []
  );
  const setGender = useCallback(
    (value: string) => setForm((f) => ({ ...f, gender: value })),
    []
  );

  const validate = useCallback((): boolean => {
    if (!number.trim()) {
      message.error('Phone number is required');
      return false;
    }
    if (!isValidPhone(number)) {
      message.error('Enter a valid 10-digit mobile number');
      return false;
    }
    if (!dob?.isValid() || !isValidPastDate(dob)) {
      message.error('Enter a valid date of birth');
      return false;
    }
    return true;
  }, [number, dob]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!validate()) return;

    const phoneNumber = normalizeToE164IndianPhone(number);
    if (!phoneNumber) {
      message.error('Please enter a valid 10-digit phone number');
      return;
    }

    setRequestingOtp(true);
    try {
      await authApi.requestOtp({ phoneNumber });
      setOtp('');
      setOtpModalOpen(true);
    } catch (err) {
      const { status, message: apiMessage } = getApiErrorInfo(err);
      if (status === 400) {
        message.error(
          'Invalid phone number. Please enter a valid number in +91 format.'
        );
      } else if (status === 500) {
        message.error('Unable to send OTP right now. Please try again.');
      } else {
        message.error(apiMessage ?? 'Failed to send OTP. Please try again.');
      }
    } finally {
      setRequestingOtp(false);
    }
  };

  const handleClose = () => {
    setForm({ number: '', dob: dayjs().startOf('day'), gender: '' });
    setOtpModalOpen(false);
    setOtp('');
    onClose();
  };

  const handleVerifyOtp = useCallback(async () => {
    if (!otp || otp.length !== 4) {
      message.error('Please enter the 4-digit verification code');
      return;
    }

    const phoneNumber = normalizeToE164IndianPhone(number);
    if (!phoneNumber) {
      message.error('Invalid phone number. Please go back and re-enter it.');
      return;
    }
    const dobIso = toDobIso(dob);

    setVerifyingOtp(true);
    try {
      await authApi.verifyOtp({
        phoneNumber,
        otp,
        ...(dobIso && { dob: dobIso }),
      });
      saveStoredDetails({
        phone: phoneNumber,
        dob: dob?.isValid() ? dob.toISOString() : null,
        gender: gender || '',
      });
      setOtpModalOpen(false);
      setOtp('');
      onConfirm();
    } catch (err) {
      const { status, message: apiMessage } = getApiErrorInfo(err);
      if (status === 400) {
        message.error('Invalid phone number. Please request OTP again.');
      } else if (status === 401) {
        message.error('Invalid OTP. Please try again.');
      } else if (status === 500) {
        message.error('Unable to verify OTP right now. Please try again.');
      } else {
        message.error(apiMessage ?? 'Failed to verify OTP. Please try again.');
      }
    } finally {
      setVerifyingOtp(false);
    }
  }, [dob, gender, number, onConfirm, otp]);

  const handleResendOtp = useCallback(async () => {
    const phoneNumber = normalizeToE164IndianPhone(number);
    if (!phoneNumber) {
      message.error('Invalid phone number. Please go back and re-enter it.');
      return;
    }

    setResendingOtp(true);
    try {
      await authApi.requestOtp({ phoneNumber });
      message.success('OTP resent successfully.');
    } catch (err) {
      const { status, message: apiMessage } = getApiErrorInfo(err);
      if (status === 400) {
        message.error(
          'Invalid phone number. Please enter a valid number in +91 format.'
        );
      } else if (status === 500) {
        message.error('Unable to resend OTP right now. Please try again.');
      } else {
        message.error(apiMessage ?? 'Failed to resend OTP. Please try again.');
      }
    } finally {
      setResendingOtp(false);
    }
  }, [number]);

  if (!isOpen) return null;

  return (
    <div
      className='fixed inset-0 z-50 flex flex-col justify-end bg-black/60 backdrop-blur-sm transition-all duration-300'
      role='dialog'
      aria-modal='true'
      onClick={handleClose}
    >
      <div
        className='relative w-full bg-white rounded-t-3xl overflow-hidden shadow-2xl max-h-[70vh] flex flex-col'
        onClick={(e) => e.stopPropagation()}
      >
        <button
          type='button'
          onClick={handleClose}
          aria-label='Close'
          className='absolute right-4 top-3 z-10 rounded-full p-1.5 text-gray-400 transition-colors hover:bg-gray-100 hover:text-gray-700'
        >
          <CloseOutlined />
        </button>
        <div className='shrink-0 pt-3 pb-2 px-5'>
          <div
            className='mx-auto w-10 h-1 rounded-full bg-gray-300'
            aria-hidden
          />
        </div>

        <form
          onSubmit={handleSubmit}
          className='p-6 space-y-5 overflow-y-auto flex-1 min-h-0'
        >
          <div className='space-y-2'>
            <label
              htmlFor='cake-user-number'
              className="block font-['Epilogue'] font-bold text-[#0D141C]"
            >
              Phone number <span className='text-red-500'>*</span>
            </label>
            <Input
              id='cake-user-number'
              type='tel'
              inputMode='numeric'
              value={number}
              onChange={(e) => setNumber(e.target.value)}
              placeholder='10-digit mobile number'
              maxLength={14}
              size='large'
              className="font-['Epilogue'] rounded-xl text-base"
            />
          </div>

          <div className='space-y-2'>
            <label
              htmlFor='cake-user-dob'
              className="block font-['Epilogue'] font-bold text-[#0D141C]"
            >
              Date of birth <span className='text-red-500'>*</span>
            </label>
            <DateWheelPicker
              id='cake-user-dob'
              value={dob}
              onChange={(date) => setDob(date)}
            />
          </div>

          <div className='space-y-2'>
            <span className="block font-['Epilogue'] font-bold text-[#0D141C]">
              Gender{' '}
              <span className='text-gray-400 font-normal'>(optional)</span>
            </span>
            <div className='flex flex-wrap gap-3'>
              {GENDER_OPTIONS.map((opt) => (
                <label
                  key={opt.value}
                  className='flex items-center gap-2 cursor-pointer'
                >
                  <input
                    type='radio'
                    name='cake-user-gender'
                    value={opt.value}
                    checked={gender === opt.value}
                    onChange={() => setGender(opt.value)}
                    className='w-4 h-4 accent-[#923a3a]'
                  />
                  <span className="font-['Epilogue'] text-sm text-[#0D141C]">
                    {opt.label}
                  </span>
                </label>
              ))}
            </div>
          </div>

          <div className='pt-2'>
            <button
              type='submit'
              disabled={requestingOtp}
              className="w-full py-4 rounded-2xl font-['Epilogue'] font-bold text-lg transition-transform shadow-md bg-[linear-gradient(135deg,#923a3a_0%,#6d2020_100%)] text-white! active:scale-[0.98]"
            >
              {requestingOtp ? 'Sending OTP...' : 'Continue to Visualise'}
            </button>
          </div>
        </form>
      </div>
      <OtpStep
        open={otpModalOpen}
        onClose={() => {
          if (verifyingOtp || resendingOtp) return;
          setOtpModalOpen(false);
          setOtp('');
        }}
        otp={otp}
        onOtpChange={(value) => setOtp(value.replace(/\D/g, '').slice(0, 4))}
        phoneNumber={number.replace(/\D/g, '').slice(-10)}
        onVerify={handleVerifyOtp}
        onResend={handleResendOtp}
        verifyLoading={verifyingOtp}
        resendLoading={resendingOtp}
      />
    </div>
  );
};
