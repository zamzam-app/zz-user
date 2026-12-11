'use client';

import { useQuery } from '@tanstack/react-query';
import { App, Form } from 'antd';
import dayjs from 'dayjs';
import { useParams, useSearchParams } from 'next/navigation';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { DynamicReviewForm } from '@/components/review/DynamicReviewForm';
import { OtpStep } from '@/components/review/OtpStep';
import { SuccessStep } from '@/components/review/SuccessStep';
import { DateWheelPicker } from '@/components/common/DateWheelPicker';
import { outletApi } from '@/lib/services/api/outlet.api';
import { reviewApi } from '@/lib/services/api/review.api';
import { authApi } from '@/lib/services/api/auth.api';
import { normalizeToE164IndianPhone } from '@/lib/utils/phone';
import type {
  CreateReviewDto,
  SubmitReviewWithOtpDto,
  UserResponse,
} from '@/types/review';
import type { FormData, FormQuestion } from '@/types/form';

const activeQuestions = (questions: FormQuestion[]) =>
  questions.filter((q) => q.isActive && !q.isDeleted);

const TARGET_REVIEW_QUESTION = 'overall experience at the store';

const normalizeText = (value: string) =>
  value.toLowerCase().replace(/\s+/g, ' ').trim();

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

function toDobIso(dob: unknown): string | undefined {
  if (dob == null) return undefined;
  const d = dob as { format?: (f: string) => string };
  if (typeof d.format === 'function') return d.format('YYYY-MM-DD');
  if (typeof dob === 'string') {
    if (/^\d{4}-\d{2}-\d{2}/.test(dob)) return dob;
    const parts = dob.split(/[/-]/);
    if (parts.length === 3 && parts[0].length <= 2 && parts[1].length <= 2)
      return `${parts[2]}-${parts[1].padStart(2, '0')}-${parts[0].padStart(2, '0')}`;
  }
  return undefined;
}

function buildCreateReviewPayload(
  formId: string,
  outletId: string,
  userId: string | undefined,
  values: Record<string, unknown>,
  formData: FormData
): CreateReviewDto {
  const answers = (values.answers as Record<string, unknown>) ?? {};
  const questions = activeQuestions(formData.questions);
  const response: UserResponse[] = questions.map((q) => ({
    questionId: q._id,
    answer:
      (answers[q._id] as string | string[] | number) ??
      (q.type === 'checkbox' ? [] : q.type === 'rating' ? 0 : ''),
  }));
  const payload: CreateReviewDto = {
    formId,
    outletId,
    response,
  };
  if (userId) payload.userId = userId;
  return payload;
}

export default function ReviewFormPage() {
  const params = useParams();
  const searchParams = useSearchParams();
  const { message } = App.useApp();
  const qrToken = params?.id as string;

  const [form] = Form.useForm();
  const [otpModalOpen, setOtpModalOpen] = useState(false);
  const [otp, setOtp] = useState('');
  const [requestingOtp, setRequestingOtp] = useState(false);
  const [resendingOtp, setResendingOtp] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [showSuccess, setShowSuccess] = useState(false);
  const [submittedRating, setSubmittedRating] = useState<number | undefined>();
  const [pendingValues, setPendingValues] = useState<Record<
    string,
    unknown
  > | null>(null);
  const [complaintReason, setComplaintReason] = useState<string | null>(null);
  const [wasComplaint, setWasComplaint] = useState(false);

  const {
    data: outletData,
    isLoading,
    error,
  } = useQuery({
    queryKey: ['outletByQr', qrToken],
    queryFn: () => outletApi.getByQrToken(qrToken),
    enabled: !!qrToken,
  });

  const formData = useMemo(
    () =>
      outletData?.form != null
        ? { ...outletData.form, outletId: outletData._id }
        : null,
    [outletData]
  );

  // The form instance is only connected once <Form> renders, so wait for it
  // before touching field values (avoids the useForm "not connected" warning).
  const isFormRendered =
    !!formData && formData.isActive && !formData.isDeleted && !showSuccess;

  useEffect(() => {
    if (!isFormRendered) return;
    if (!form.getFieldValue('dob')) {
      form.setFieldValue('dob', dayjs().startOf('day'));
    }
  }, [form, isFormRendered]);

  const targetQuestionId = useMemo(() => {
    if (!formData) return undefined;
    const match = activeQuestions(formData.questions).find(
      (q) =>
        q.title &&
        normalizeText(q.title) === normalizeText(TARGET_REVIEW_QUESTION)
    );
    return match?._id;
  }, [formData]);

  const { data: recentReviewsData } = useQuery({
    queryKey: ['reviews', outletData?._id],
    queryFn: () =>
      reviewApi.getAll({
        outletId: outletData?._id,
        limit: 6,
      }),
    enabled: !!outletData?._id,
  });

  const recentReviews = useMemo(() => {
    if (!recentReviewsData || !targetQuestionId) return [];
    const rawList = Array.isArray(recentReviewsData)
      ? recentReviewsData
      : Array.isArray(recentReviewsData.data)
        ? recentReviewsData.data
        : Array.isArray(
              (recentReviewsData as unknown as { reviews?: unknown }).reviews
            )
          ? (recentReviewsData as unknown as { reviews: unknown[] }).reviews
          : [];

    return rawList
      .slice()
      .sort((a, b) => {
        const aTime = Date.parse(
          String((a as { createdAt?: string }).createdAt ?? '')
        );
        const bTime = Date.parse(
          String((b as { createdAt?: string }).createdAt ?? '')
        );
        const normalizedATime = Number.isFinite(aTime) ? aTime : 0;
        const normalizedBTime = Number.isFinite(bTime) ? bTime : 0;
        return normalizedBTime - normalizedATime;
      })
      .map((review) => {
        const responses =
          (review as { userResponses?: unknown[] }).userResponses ??
          (review as { response?: unknown[] }).response ??
          [];
        const answer = (
          responses as Array<{
            questionId?: string | { _id?: string; title?: string };
            answer?: unknown;
          }>
        ).find((resp) => {
          if (!resp.questionId) return false;
          if (typeof resp.questionId === 'string') {
            return resp.questionId === targetQuestionId;
          }
          const title = resp.questionId.title;
          return (
            typeof title === 'string' &&
            normalizeText(title) === normalizeText(TARGET_REVIEW_QUESTION)
          );
        })?.answer;
        const text = Array.isArray(answer)
          ? answer.map(String).join(', ')
          : answer != null
            ? String(answer)
            : '';
        const overallRating =
          (review as { overallRating?: number }).overallRating ??
          (review as { rating?: number }).rating ??
          0;
        const customerName =
          (review as { userId?: { name?: string } }).userId?.name ??
          (review as { user?: { name?: string } }).user?.name ??
          'Customer';
        return {
          name: customerName,
          rating: Number.isFinite(overallRating) ? Number(overallRating) : 0,
          text,
          date: (review as { createdAt?: string }).createdAt
            ? new Date(
                (review as { createdAt: string }).createdAt
              ).toLocaleDateString('en-IN', {
                day: '2-digit',
                month: 'short',
                year: 'numeric',
              })
            : undefined,
        };
      })
      .filter((item) => item.text.trim().length > 0 && item.rating > 4.3);
  }, [recentReviewsData, targetQuestionId]);

  const handleSubmit = useCallback(
    async (values: Record<string, unknown>) => {
      if (requestingOtp) return;
      const phoneNumber = normalizeToE164IndianPhone(values.phone);
      if (!phoneNumber) {
        message.error('Please enter a valid 10-digit phone number');
        return;
      }

      setRequestingOtp(true);
      try {
        await authApi.requestOtp({
          phoneNumber,
        });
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
        return;
      } finally {
        setRequestingOtp(false);
      }

      setPendingValues(values);
      setOtpModalOpen(true);
    },
    [message, requestingOtp]
  );

  const handleOtpVerify = useCallback(async () => {
    if (!otp || otp.length !== 4) {
      message.error('Please enter the 4-digit verification code');
      return;
    }
    if (!pendingValues || !formData) {
      message.error('Form data missing. Please try again.');
      return;
    }
    const phoneNumber = normalizeToE164IndianPhone(pendingValues.phone);
    if (!phoneNumber) {
      message.error('Invalid phone number.');
      return;
    }
    setSubmitting(true);
    try {
      const nameTrimmed =
        typeof pendingValues.name === 'string' ? pendingValues.name.trim() : '';
      const emailTrimmed =
        typeof pendingValues.email === 'string'
          ? pendingValues.email.trim()
          : '';
      const dobIso = toDobIso(pendingValues.dob);
      const outletId =
        formData.outletId ?? searchParams.get('outletId') ?? formData._id;
      const outletTableId =
        outletData?.table?._id ??
        searchParams.get('outletTableId') ??
        undefined;
      const reviewPayload = buildCreateReviewPayload(
        formData._id,
        outletId,
        undefined,
        pendingValues,
        formData
      );
      const payload: SubmitReviewWithOtpDto = {
        phoneNumber,
        otp,
        ...(nameTrimmed && { name: nameTrimmed }),
        ...(emailTrimmed && { email: emailTrimmed }),
        ...(dobIso && { dob: dobIso }),
        formId: reviewPayload.formId,
        outletId: reviewPayload.outletId,
        response: reviewPayload.response,
        ...(outletTableId && { outletTableId }),
        ...(complaintReason?.trim() && {
          isComplaint: true,
          complaintReason: complaintReason.trim(),
        }),
      };
      const res = await reviewApi.submitWithOtp(payload);
      const currentWasComplaint = !!complaintReason?.trim();
      setComplaintReason(null);
      setSubmittedRating(res.overallRating);
      setOtpModalOpen(false);
      setOtp('');
      setPendingValues(null);
      setShowSuccess(true);
      setWasComplaint(currentWasComplaint);
    } catch (err) {
      const { status, message: apiMessage } = getApiErrorInfo(err);
      if (status === 400) {
        message.error('Invalid phone number. Please request OTP again.');
      } else if (status === 401) {
        message.error('Invalid OTP. Please try again.');
      } else if (status === 500) {
        message.error(
          'Server error while submitting review. Please try again.'
        );
      } else {
        message.error(
          apiMessage ?? 'Failed to submit review. Please try again.'
        );
      }
    } finally {
      setSubmitting(false);
    }
  }, [
    otp,
    pendingValues,
    formData,
    outletData?.table?._id,
    searchParams,
    complaintReason,
    message,
  ]);

  const handleOtpResend = useCallback(async () => {
    if (resendingOtp || requestingOtp) return;
    const phoneNumber = normalizeToE164IndianPhone(pendingValues?.phone);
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
  }, [message, pendingValues?.phone, requestingOtp, resendingOtp]);

  const handleFinishFailed = useCallback(
    (info: { errorFields: { errors: string[] }[] }) => {
      const firstError = info.errorFields?.[0]?.errors?.[0];
      message.error(firstError ?? 'Please fill all required fields');
    },
    [message]
  );

  const handleComplaintSubmit = useCallback((reason: string) => {
    setComplaintReason(reason);
  }, []);

  if (!qrToken) {
    return (
      <div className='min-h-screen bg-white flex items-center justify-center'>
        <p className='text-gray-500'>Invalid link.</p>
      </div>
    );
  }

  if (isLoading) {
    return (
      <div className='min-h-screen bg-white flex items-center justify-center'>
        <div className='text-gray-500'>Loading...</div>
      </div>
    );
  }

  if (error || !outletData) {
    const is404 =
      error &&
      typeof error === 'object' &&
      'status' in error &&
      (error as { status?: number }).status === 404;
    return (
      <div className='min-h-screen bg-white flex items-center justify-center px-6'>
        <p className='text-gray-500 text-center'>
          {is404
            ? 'Invalid or expired link.'
            : error && typeof error === 'object' && 'message' in error
              ? String((error as { message: string }).message)
              : 'Failed to load. Please try again later.'}
        </p>
      </div>
    );
  }

  if (!formData) {
    return (
      <div className='min-h-screen bg-white flex items-center justify-center px-6'>
        <p className='text-gray-500 text-center'>
          This outlet has no feedback form.
        </p>
      </div>
    );
  }

  if (showSuccess) {
    return (
      <div className='min-h-screen bg-white'>
        <div className='max-w-md mx-auto h-full min-h-screen'>
          <SuccessStep rating={submittedRating} isComplaint={wasComplaint} />
        </div>
      </div>
    );
  }

  const activeForm = formData.isActive && !formData.isDeleted;
  if (!activeForm) {
    return (
      <div className='min-h-screen bg-white flex items-center justify-center'>
        <p className='text-gray-500'>This form is not available.</p>
      </div>
    );
  }

  return (
    <div className='min-h-screen bg-white'>
      <div className='max-w-md mx-auto h-full min-h-screen'>
        <DynamicReviewForm
          form={form}
          questions={formData.questions}
          outletName={outletData.name}
          outletAddress={outletData.address}
          previousReviews={recentReviews}
          renderDob={(formInstance) => (
            <DateWheelPicker
              value={formInstance.getFieldValue('dob') ?? null}
              onChange={(date) => formInstance.setFieldValue('dob', date)}
              className='bg-white'
              highlightTextClassName="font-['Epilogue'] text-base text-[#3DCA84]"
            />
          )}
          onSubmit={handleSubmit}
          onFinishFailed={handleFinishFailed}
          onComplaintSubmit={handleComplaintSubmit}
          loading={requestingOtp}
        />
        <OtpStep
          open={otpModalOpen}
          onClose={() => {
            setOtpModalOpen(false);
            setOtp('');
          }}
          otp={otp}
          onOtpChange={(value) => setOtp(value.replace(/\D/g, '').slice(0, 4))}
          phoneNumber={String(pendingValues?.phone ?? '')}
          onVerify={handleOtpVerify}
          onResend={handleOtpResend}
          verifyLoading={submitting}
          resendLoading={resendingOtp}
          theme='green'
        />
      </div>
    </div>
  );
}
