'use client';

import type { FormInstance } from 'antd';
import { Button, Checkbox, DatePicker, Form, Input, Rate, Radio } from 'antd';
import { useCallback, useMemo, useState } from 'react';
import { ComplaintModal } from '@/components/review/ComplaintModal';
import type { FormQuestion } from '@/types/form';
import { StarFilled } from '@ant-design/icons';

export type DynamicReviewFormProps = {
  form: FormInstance;
  questions: FormQuestion[];
  outletName?: string;
  outletAddress?: string;
  previousReviews?: Array<{
    name: string;
    rating: number;
    text: string;
    date?: string;
  }>;
  renderDob?: (form: FormInstance) => React.ReactNode;
  onSubmit: (values: Record<string, unknown>) => void;
  onFinishFailed?: (info: { errorFields: Array<{ errors: string[] }> }) => void;
  onComplaintSubmit?: (reason: string) => void;
  loading: boolean;
};

const activeQuestions = (questions: FormQuestion[]) =>
  questions.filter((q) => q.isActive && !q.isDeleted);

const displayCustomerName = (name: string): string => {
  const trimmed = name.trim();
  if (!trimmed) return 'Customer';
  const first = trimmed.split(/\s+/)[0];
  if (first.length >= 10) return first;
  const maxLen = 12;
  return trimmed.length > maxLen ? `${trimmed.slice(0, maxLen)}…` : trimmed;
};

function RateField({
  value,
  onChange,
  count = 5,
  allowHalf,
  allowClear,
  disabled,
}: {
  value?: number;
  onChange?: (value: number) => void;
  count?: number;
  allowHalf?: boolean;
  allowClear?: boolean;
  disabled?: boolean;
}) {
  return (
    <div className='flex justify-center'>
      <Rate
        value={value}
        onChange={onChange}
        count={count}
        allowHalf={allowHalf}
        allowClear={allowClear}
        disabled={disabled}
        style={{ fontSize: 44, color: '#3DCA84' }}
        character={<StarFilled />}
      />
    </div>
  );
}
export function DynamicReviewForm({
  form,
  questions,
  outletName,
  outletAddress,
  previousReviews,
  renderDob,
  onSubmit,
  onFinishFailed,
  onComplaintSubmit,
  loading,
}: DynamicReviewFormProps) {
  const [complaintModalOpen, setComplaintModalOpen] = useState(false);
  const questionsToShow = useMemo(
    () =>
      activeQuestions(questions)
        .slice()
        .sort((a, b) => {
          const aTime = Date.parse(a.createdAt ?? '');
          const bTime = Date.parse(b.createdAt ?? '');
          const aHasTime = Number.isFinite(aTime);
          const bHasTime = Number.isFinite(bTime);
          if (aHasTime && bHasTime && aTime !== bTime) return aTime - bTime;
          return a._id.localeCompare(b._id);
        }),
    [questions]
  );

  // iOS Safari can keep the latest text/autofill value uncommitted until blur.
  const handleSubmitClick = useCallback(() => {
    (document.activeElement as HTMLElement | null)?.blur();
    requestAnimationFrame(() => form.submit());
  }, [form]);

  const handleComplaintSubmit = useCallback(
    (reason: string) => {
      onComplaintSubmit?.(reason);
      setComplaintModalOpen(false);
    },
    [onComplaintSubmit]
  );

  const reviewPreviewItems = previousReviews ?? [];

  return (
    <div className='pt-4 pb-[calc(7rem+env(safe-area-inset-bottom))]'>
      {/* Header: outlet name (form-name size), address, form title (large) */}
      <header className='px-6 py-4 text-center'>
        {outletName && (
          <h2 className="font-['Epilogue'] font-semibold text-[22px] text-gray-900">
            {outletName}
            {outletAddress ? `, ${outletAddress}` : ''}
          </h2>
        )}
      </header>

      <section className='px-6 pb-6'>
        <div className='max-w-2xl mx-auto'>
          <div className='flex items-end justify-between'>
            <div>
              <h1 className="font-['Epilogue'] text-lg font-semibold text-gray-900">
                What people say about {outletName ?? 'this outlet'}
              </h1>
            </div>
          </div>
          {reviewPreviewItems.length > 0 ? (
            <div className='mt-1 flex gap-3 overflow-x-auto pb-2 -mx-1 px-1 snap-x snap-mandatory [scrollbar-width:none] [&::-webkit-scrollbar]:hidden'>
              {reviewPreviewItems.map((review, index) => (
                <article
                  key={`${review.name}-${index}`}
                  className='min-w-[240px] max-w-[260px] snap-start rounded-2xl border border-gray-200 bg-white px-4 py-3 shadow-[0_6px_20px_rgba(15,23,42,0.06)]'
                >
                  <div className='flex items-center gap-1 text-[#3DCA84]'>
                    <StarFilled className='text-sm' />
                    <span className="font-['Epilogue'] text-sm font-semibold text-gray-900">
                      {review.rating.toFixed(1)}
                    </span>
                  </div>
                  <p className="mt-2 font-['Epilogue'] text-sm text-gray-700 leading-relaxed">
                    {review.text}
                  </p>
                  <div className='mt-3 flex items-center justify-between text-xs text-gray-500'>
                    <span className="font-['Epilogue'] font-medium text-gray-600">
                      {displayCustomerName(review.name)}
                    </span>
                    {review.date && (
                      <span className="font-['Epilogue']">{review.date}</span>
                    )}
                  </div>
                </article>
              ))}
            </div>
          ) : null}
        </div>
      </section>

      <div className='px-6 pt-2 mb-8 review-form-no-inline-errors'>
        <Form
          form={form}
          layout='vertical'
          onFinish={onSubmit}
          onFinishFailed={onFinishFailed}
          size='large'
          className='space-y-5 '
        >
          {/* NAME */}
          <Form.Item
            name='name'
            label={
              <span className="font-['Epilogue'] text-gray-700 font-medium">
                Name
              </span>
            }
            rules={[{ required: true, message: 'Please enter your name' }]}
          >
            <Input
              placeholder='Enter your name'
              className='w-full rounded-xl px-4 py-4 h-12 text-base
             border-none! 
             bg-[#F1F5F3]! 
             text-[#4A6D5F]! 
             placeholder-[#8FA39B]! 
             transition-all
             focus:ring-2! 
             focus:ring-[#3DCA84]! 
             focus:outline-none!'
            />
          </Form.Item>

          {/* PHONE */}
          <Form.Item
            name='phone'
            label={
              <span className="font-['Epilogue'] text-gray-700 font-medium">
                Phone Number
              </span>
            }
            rules={[
              { required: true, message: 'Please enter your phone number' },
              {
                pattern: /^\d{10}$/,
                message: 'Please enter a valid 10-digit phone number',
              },
            ]}
          >
            <Input
              placeholder='Enter your phone number'
              autoComplete='off'
              prefix={
                <span className='text-[#4A6D5F] font-medium mr-1'>+91</span>
              }
              maxLength={10}
              inputMode='numeric'
              className='w-full rounded-xl px-4 py-4 h-12 text-base
                         border-none! 
                         border-transparent!
                         shadow-none!
                         bg-[#F1F5F3]! 
                         text-[#4A6D5F]! 
                         placeholder-[#8FA39B]! 
                         transition-all
                         /* no borders appear on hover */
                         [&.ant-input-affix-wrapper]:border-none!
                         [&.ant-input-affix-wrapper]:border-transparent!
                         [&.ant-input-affix-wrapper]:shadow-none!
                         [&.ant-input-affix-wrapper]:bg-[#F1F5F3]!
                         [&.ant-input-affix-wrapper:hover]:border-none!
                         [&.ant-input-affix-wrapper:hover]:border-transparent!

                         /*  Green Ring*/
                         [&.ant-input-affix-wrapper-focused]:border-none!
                         [&.ant-input-affix-wrapper-focused]:border-transparent!
                         [&.ant-input-affix-wrapper-focused]:shadow-none!
                         [&.ant-input-affix-wrapper-focused]:ring-2!
                         [&.ant-input-affix-wrapper-focused]:ring-[#3DCA84]!
                         focus:outline-none!
                         focus:border-none!'
              onChange={(e) => {
                const val = e.target.value.replace(/\D/g, '');
                form.setFieldValue('phone', val);
              }}
            />
          </Form.Item>
          {/* EMAIL */}
          <Form.Item
            name='email'
            label={
              <span className="font-['Epilogue'] text-gray-700 font-medium">
                Email (optional)
              </span>
            }
          >
            <Input
              type='email'
              placeholder='Enter your email'
              className='w-full rounded-xl px-4 py-4 h-12 text-base
             border-none! 
             bg-[#F1F5F3]! 
             text-[#4A6D5F]! 
             placeholder-[#8FA39B]! 
             transition-all
             focus:ring-2! 
             focus:ring-[#3DCA84]! 
             focus:outline-none!'
            />
          </Form.Item>

          {/* DOB */}
          <Form.Item
            name='dob'
            label={
              <span className="font-['Epilogue'] text-gray-700 font-medium">
                Date of Birth (optional)
              </span>
            }
          >
            {renderDob ? (
              renderDob(form)
            ) : (
              <DatePicker
                placeholder='Select date of birth'
                format='DD/MM/YYYY'
                className='w-full rounded-xl px-4 py-4 h-12 text-base
                border-none! 
                bg-[#F1F5F3]! 
                text-[#4A6D5F]! 
                [&.ant-picker]:border-none!
                [&.ant-picker]:shadow-none!
                [&.ant-picker]:bg-[#F1F5F3]!
                [&.ant-picker:hover]:border-none!
                [&.ant-picker:hover]:bg-[#F1F5F3]!
                /*Focus State - Green Ring */
                [&.ant-picker-focused]:ring-2!
                [&.ant-picker-focused]:ring-[#3DCA84]!
                [&.ant-picker-focused]:shadow-none!
                transition-all'
              />
            )}
          </Form.Item>

          {/* DYNAMIC QUESTIONS */}
          {questionsToShow.map((question, index) => {
            const isOverallRating =
              question.type === 'rating' &&
              question.title?.toLowerCase().includes('overall rating');
            const questionNumber = isOverallRating
              ? null
              : questionsToShow
                  .slice(0, index + 1)
                  .filter(
                    (q) =>
                      !(
                        q.type === 'rating' &&
                        q.title?.toLowerCase().includes('overall rating')
                      )
                  ).length;
            // The overall star rating is always mandatory, whatever the form's
            // own "required" setting says; the backend enforces the same rule.
            const isMandatoryOverallStar =
              question.type === 'rating' &&
              /^overall\b/i.test((question.title ?? '').trim());
            const isRequired = question.isRequired || isMandatoryOverallStar;
            const labelText =
              questionNumber != null
                ? `${questionNumber}. ${question.title}`
                : question.title;

            return (
              <div key={question._id} className='space-y-2'>
                <Form.Item
                  name={['answers', question._id]}
                  label={
                    <div>
                      <span className="font-['Epilogue'] text-gray-800 font-semibold">
                        {labelText}
                        {isRequired && (
                          <span className='text-red-500 ml-0.5'>*</span>
                        )}
                      </span>
                      {question.hint && (
                        <p
                          className='text-gray-500 text-sm mt-1 pl-4'
                          style={{ fontWeight: 400 }}
                        >
                          {question.hint}
                        </p>
                      )}
                    </div>
                  }
                  rules={
                    isRequired
                      ? [
                          {
                            required: true,
                            message: `Please answer: ${question.title}`,
                          },
                          ...(question.type === 'rating'
                            ? [
                                {
                                  // One star is the lowest rating there is.
                                  type: 'number' as const,
                                  min: 1,
                                  message: `Please give at least 1 star: ${question.title}`,
                                },
                              ]
                            : []),
                        ]
                      : undefined
                  }
                >
                  {question.type === 'rating' && (
                    <RateField
                      count={question.maxRatings ?? 5}
                      allowHalf={question.starStep === 0.5}
                      allowClear={!isRequired}
                    />
                  )}

                  {question.type === 'short_answer' && (
                    <Input
                      placeholder='Your answer'
                      className='w-full rounded-xl px-4 py-4 h-12 text-base
                                 border-none! 
                               bg-[#F1F5F3]! 
                               text-[#4A6D5F]! 
                               placeholder-[#8FA39B]! 
                                 transition-all
                                 focus:ring-2! 
                                 focus:ring-[#3DCA84]! 
                                 focus:outline-none!'
                    />
                  )}

                  {question.type === 'paragraph' && (
                    <Input.TextArea
                      rows={4}
                      placeholder='Your answer'
                      className='w-full rounded-xl px-4 py-4 h-12 text-base
                                 border-none! 
                               bg-[#F1F5F3]! 
                               text-[#32403B]! 
                               placeholder-[#8FA39B]! 
                                 transition-all
                                 focus:ring-2! 
                               focus:ring-[#4A6D5F]! 
                                 focus:outline-none!'
                    />
                  )}
                  {question.type === 'multiple_choice' && (
                    <Radio.Group className='flex flex-col gap-3 mt-2 mb-4'>
                      {(question.options ?? []).map((opt, idx) => (
                        <div key={idx} className='block'>
                          <Radio
                            value={opt.text}
                            className="text-gray-700 font-medium font-['Epilogue'] border-none! outline-none!
                             [&.ant-radio-wrapper:hover_.ant-radio-inner]:border-[#3DCA84]!
                             [&_.ant-radio-checked_.ant-radio-inner]:border-[#3DCA84]!
                             [&_.ant-radio-checked_.ant-radio-inner]:bg-white!
                             [&_.ant-radio-inner:after]:bg-[#3DCA84]!
                             [&_.ant-radio-input:focus+.ant-radio-inner]:shadow-none!
                             [&.ant-radio-wrapper:hover]:bg-transparent!
                             "
                          >
                            {opt.text}
                          </Radio>
                        </div>
                      ))}
                    </Radio.Group>
                  )}

                  {question.type === 'checkbox' && (
                    <Checkbox.Group className='flex flex-col gap-2'>
                      {(question.options ?? []).map((opt, idx) => (
                        <Checkbox key={idx} value={opt.text}>
                          {opt.text}
                        </Checkbox>
                      ))}
                    </Checkbox.Group>
                  )}
                </Form.Item>
              </div>
            );
          })}
        </Form>

        <div className='flex justify-center mt-6 mb-6'>
          <button
            type='button'
            onClick={() => setComplaintModalOpen(true)}
            className="font-['Epilogue'] text-sm font-medium py-2.5 px-6 rounded-xl bg-white text-black border border-black transition-all hover:opacity-90"
          >
            Report a complaint
          </button>
        </div>
      </div>

      <ComplaintModal
        open={complaintModalOpen}
        onClose={() => setComplaintModalOpen(false)}
        onSubmit={handleComplaintSubmit}
      />

      <div className='fixed bottom-0 left-0 right-0 z-10 p-4 pb-[calc(1rem+env(safe-area-inset-bottom))] bg-white/95 backdrop-blur-sm'>
        <Button
          type='primary'
          block
          size='large'
          onClick={handleSubmitClick}
          loading={loading}
          className=" font-['Epilogue']! text-gray-700! font-medium
      h-14 rounded-2xl text-lg border-none! transition-all
      bg-[#3DCA84]! 
      hover:bg-[#34b375]! 
      hover:text-[#1C2B25]!
      active:scale-[0.98]!
    "
        >
          Submit Feedback
        </Button>
      </div>
    </div>
  );
}
