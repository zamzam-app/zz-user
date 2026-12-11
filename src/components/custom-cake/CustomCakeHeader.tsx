import { ArrowLeftOutlined } from '@ant-design/icons';
import { useRouter } from 'next/navigation';

export const CustomCakeHeader = () => {
  const router = useRouter();

  return (
    <header className='sticky top-0 z-30 flex items-center justify-center px-6 py-4 bg-white border-b border-gray-100'>
      {/* Back Button */}
      <button
        onClick={() => router.push('/cake-library')}
        className='absolute left-4 z-50 p-2 rounded-full hover:bg-gray-100 transition'
        aria-label='Back to cake library'
      >
        <ArrowLeftOutlined className='text-xl hover:text-[#751414]' />
      </button>

      <h1 className='font-bold text-base text-[#7A2D2A]'>Upload Reference</h1>
    </header>
  );
};
