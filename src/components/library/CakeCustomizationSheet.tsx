import { useState, useEffect } from 'react';
import Image from 'next/image';
import { CheckOutlined, CloseOutlined, StarOutlined } from '@ant-design/icons';
import { Product } from '@/types/product';
import { CakeCustomizationOption } from '@/types/customization';
import { customizationApi } from '@/lib/services/api/customization.api';
import {
  CakeUserDetailsModal,
  type CakeUserDetails,
} from '@/components/cake/CakeUserDetailsModal';
import { CakeVisualiserModal } from '@/components/custom-cake/CakeVisualiserModal';
import {
  buildWhatsAppUrl,
  getCakeWhatsAppPhoneNumber,
  openWhatsAppUrl,
} from '@/lib/utils/whatsapp';

interface CakeCustomizationSheetProps {
  isOpen: boolean;
  onClose: () => void;
  cake: Product | null;
}

interface OptionBoxProps {
  label: string;
  price?: number;
  selected: boolean;
  onClick: () => void;
  role: 'radio' | 'checkbox';
  large?: boolean;
  showTick?: boolean;
}

function OptionBox({
  label,
  price,
  selected,
  onClick,
  role,
  large,
  showTick,
}: OptionBoxProps) {
  return (
    <button
      type='button'
      role={role}
      aria-checked={selected}
      onClick={onClick}
      className={`relative flex min-w-0 flex-col items-center justify-center gap-1 rounded-[14px] border-[1.5px] px-3 py-2 leading-none font-['Epilogue'] font-semibold transition-all active:scale-[0.97] focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-[#923a3a]/35 ${
        large ? 'min-h-18 md:min-h-21' : 'min-h-14 md:min-h-16'
      } ${
        selected
          ? 'border-[#6d2020] bg-[linear-gradient(135deg,#923a3a_0%,#6d2020_100%)] text-white! shadow-md'
          : 'border-gray-200 bg-white text-gray-700 hover:border-[#c9a0a0] hover:bg-[#fffafa]'
      }`}
    >
      {showTick && (
        <span
          aria-hidden
          className={`absolute right-2 top-2 flex h-4.5 w-4.5 items-center justify-center rounded-md border-[1.5px] ${
            selected ? 'border-white bg-white' : 'border-slate-300'
          }`}
        >
          {selected && (
            <CheckOutlined className='text-[10px] text-[#923a3a]!' />
          )}
        </span>
      )}
      <span
        className={`max-w-full truncate whitespace-nowrap ${large ? 'text-2xl md:text-[33px]' : 'text-lg md:text-[25px]'}`}
      >
        {label}
      </span>
      {price !== undefined && price > 0 && (
        <span
          className={`max-w-full truncate whitespace-nowrap text-sm md:text-[17px] font-medium ${selected ? 'text-white/80!' : 'text-gray-500'}`}
        >
          + ₹{price}
        </span>
      )}
    </button>
  );
}

export function CakeCustomizationSheet({
  isOpen,
  onClose,
  cake,
}: CakeCustomizationSheetProps) {
  const [optionsData, setOptionsData] = useState<{
    shapes: CakeCustomizationOption[];
    flavors: CakeCustomizationOption[];
    decorations: CakeCustomizationOption[];
  }>({ shapes: [], flavors: [], decorations: [] });
  const [isLoadingOptions, setIsLoadingOptions] = useState(false);

  // State
  const [selectedWeightIndex, setSelectedWeightIndex] = useState<number>(0);
  const [selectedShape, setSelectedShape] = useState('');
  const [selectedFlavor, setSelectedFlavor] = useState('');
  const [selectedDecorations, setSelectedDecorations] = useState<string[]>([]);
  const [cakeText, setCakeText] = useState('');
  const [additionalRequests, setAdditionalRequests] = useState('');

  // Modals
  const [isUserDetailsOpen, setIsUserDetailsOpen] = useState(false);
  const [isVisualiserOpen, setIsVisualiserOpen] = useState(false);
  const [userDetails, setUserDetails] = useState<CakeUserDetails | null>(null);

  // Reset when a new cake opens
  useEffect(() => {
    if (isOpen && cake) {
      setSelectedWeightIndex(0);
      setSelectedShape('');
      setSelectedFlavor('');
      setSelectedDecorations([]);
      setCakeText('');
      setAdditionalRequests('');
    }
  }, [isOpen, cake]);

  useEffect(() => {
    if (!isOpen) return;

    const fetchOptions = async () => {
      setIsLoadingOptions(true);
      try {
        const res = await customizationApi.getAll([
          'shape',
          'flavor',
          'decoration',
        ]);
        if (res?.data) {
          setOptionsData({
            shapes: res.data.filter((o) => o.type === 'shape'),
            flavors: res.data.filter((o) => o.type === 'flavor'),
            decorations: res.data.filter((o) => o.type === 'decoration'),
          });
        }
      } catch (err) {
        console.error('Failed to fetch customization options:', err);
      } finally {
        setIsLoadingOptions(false);
      }
    };

    fetchOptions();
  }, [isOpen]);

  // Lock background page scroll while the sheet is open. `position: fixed`
  // is used (not just overflow: hidden) because iOS Safari ignores
  // overflow on body for touch scrolling.
  const isSheetVisible = isOpen && !!cake;
  useEffect(() => {
    if (!isSheetVisible) return;

    const scrollY = window.scrollY;
    const { style } = document.body;
    const htmlStyle = document.documentElement.style;
    const prevHtmlOverflow = htmlStyle.overflow;
    const prev = {
      position: style.position,
      top: style.top,
      width: style.width,
      overflow: style.overflow,
    };

    style.position = 'fixed';
    style.top = `-${scrollY}px`;
    style.width = '100%';
    style.overflow = 'hidden';
    // Also hide the viewport scrollbar (it belongs to <html>)
    htmlStyle.overflow = 'hidden';

    return () => {
      style.position = prev.position;
      style.top = prev.top;
      style.width = prev.width;
      style.overflow = prev.overflow;
      htmlStyle.overflow = prevHtmlOverflow;
      window.scrollTo(0, scrollY);
    };
  }, [isSheetVisible]);

  if (!isOpen || !cake) return null;

  const imageUrl = cake.images?.[0];

  // Pricing calculations
  const weightRow = cake.pricing?.[selectedWeightIndex];
  const basePrice = weightRow?.amount || cake.price || 0;

  const selectedShapeOption = optionsData.shapes.find(
    (s) => s.name === selectedShape
  );
  const shapePrice = selectedShapeOption?.price || 0;

  const selectedFlavorOption = optionsData.flavors.find(
    (f) => f.name === selectedFlavor
  );
  const flavorPrice = selectedFlavorOption?.price || 0;

  const decorationsPrice = selectedDecorations.reduce((total, decName) => {
    const decOption = optionsData.decorations.find((d) => d.name === decName);
    return total + (decOption?.price || 0);
  }, 0);

  const totalPrice = basePrice + shapePrice + flavorPrice + decorationsPrice;

  const handleOrder = () => {
    const weightLabel = weightRow
      ? `${weightRow.quantityValue} ${weightRow.quantityUnit}`
      : 'Default';
    const message =
      `Hi! I would like to order a Cake.\n\n` +
      `*Cake Details:*\n` +
      `• Name: ${cake.name}\n` +
      `• Weight: ${weightLabel}\n` +
      `• Flavour: ${selectedFlavor.trim() || 'None'}\n` +
      `• Shape: ${selectedShape ? selectedShape.charAt(0).toUpperCase() + selectedShape.slice(1) : 'None'}\n` +
      `• Decorations: ${selectedDecorations.join(', ') || 'None'}\n` +
      `• Cake Text: ${cakeText.trim() || 'None'}\n` +
      `• Additional requests: ${additionalRequests.trim() || 'None'}\n` +
      `• Total Price: ₹${totalPrice}\n`;

    const finalMessage = imageUrl
      ? `${message}\nReference image: ${imageUrl}`
      : message;
    const whatsappUrl = buildWhatsAppUrl(
      getCakeWhatsAppPhoneNumber(),
      finalMessage
    );
    openWhatsAppUrl(whatsappUrl);
  };

  const toggleDecoration = (item: string) => {
    setSelectedDecorations((prev) =>
      prev.includes(item) ? prev.filter((d) => d !== item) : [...prev, item]
    );
  };

  // Check if required fields are filled (assuming weight is required)
  const hasPricing = cake.pricing && cake.pricing.length > 0;
  const isWeightSelected = hasPricing ? selectedWeightIndex >= 0 : true;
  const isFormValid = isWeightSelected;

  return (
    <>
      <div
        className='fixed inset-0 z-50 flex flex-col justify-end overscroll-none bg-black/60 backdrop-blur-sm transition-all duration-300'
        role='dialog'
        aria-modal='true'
        onClick={onClose}
      >
        <div
          className='relative w-full bg-white rounded-t-3xl overflow-hidden shadow-2xl h-[92vh] flex flex-col'
          onClick={(e) => e.stopPropagation()}
        >
          {/* Header */}
          <div className='relative shrink-0 flex items-center justify-center px-14 py-4 border-b border-gray-100 bg-white'>
            <button
              type='button'
              onClick={onClose}
              aria-label='Close'
              className='absolute right-4 top-1/2 -translate-y-1/2 rounded-full p-1.5 text-gray-400 transition-colors hover:bg-gray-100 hover:text-gray-700'
            >
              <CloseOutlined />
            </button>
            <h3 className="font-['Epilogue'] font-bold text-gray-900 text-xl md:text-[28px] leading-tight text-center truncate">
              {cake.name}
            </h3>
          </div>

          {/* Pinned cake photo */}
          {imageUrl && (
            <div className='shrink-0 bg-white px-6 py-3.5 border-b border-gray-100 shadow-[0_6px_12px_-8px_rgba(0,0,0,0.2)] z-10'>
              <div className='relative h-[18vh] md:h-[23vh] w-full rounded-[18px] overflow-hidden shadow-sm'>
                <Image
                  src={imageUrl}
                  alt={cake.name}
                  fill
                  className='object-cover'
                  sizes='(max-width: 768px) 100vw, 680px'
                />
              </div>
            </div>
          )}

          {/* Content */}
          <div className='p-6 overflow-y-auto overscroll-contain flex-1 min-h-0 space-y-8 bg-gray-50/50 pb-32 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden'>
            {/* Section 1: Choose Weight */}
            {cake.pricing && cake.pricing.length > 0 && (
              <div className='space-y-4'>
                <h4 className="font-['Epilogue'] font-bold text-[#0D141C] text-lg md:text-2xl flex justify-between">
                  <span>
                    Choose Weight{' '}
                    <span className='text-red-500 text-sm md:text-base'>*</span>
                  </span>
                  <span className='text-xs md:text-base font-normal text-gray-500 bg-gray-100 px-2 py-1 rounded'>
                    Required
                  </span>
                </h4>
                <div
                  role='radiogroup'
                  aria-label='Choose weight'
                  className='grid grid-cols-2 gap-3'
                >
                  {cake.pricing.map((row, index) => (
                    <OptionBox
                      key={index}
                      role='radio'
                      large
                      label={`${row.quantityValue} ${row.quantityUnit}`}
                      price={row.amount}
                      selected={selectedWeightIndex === index}
                      onClick={() => setSelectedWeightIndex(index)}
                    />
                  ))}
                </div>
              </div>
            )}

            {/* Loading State for options */}
            {isLoadingOptions && (
              <div className='py-8 flex justify-center'>
                <div className='w-8 h-8 border-4 border-[#923a3a]/20 border-t-[#923a3a] rounded-full animate-spin' />
              </div>
            )}

            {/* Section 2: Choose Flavour */}
            {!isLoadingOptions && optionsData.flavors.length > 0 && (
              <div className='space-y-4'>
                <h4 className="font-['Epilogue'] font-bold text-[#0D141C] text-lg md:text-2xl flex justify-between">
                  <span>Choose Flavour</span>
                  <span className='text-xs md:text-base font-normal text-gray-400'>
                    Optional
                  </span>
                </h4>
                <div
                  role='radiogroup'
                  aria-label='Choose flavour'
                  className='grid grid-cols-2 md:grid-cols-3 gap-3'
                >
                  {optionsData.flavors.map((flavorOpt) => (
                    <OptionBox
                      key={flavorOpt._id || flavorOpt.name}
                      role='radio'
                      label={flavorOpt.name}
                      price={flavorOpt.price}
                      selected={selectedFlavor === flavorOpt.name}
                      onClick={() =>
                        // Tap again to deselect (optional field)
                        setSelectedFlavor(
                          selectedFlavor === flavorOpt.name
                            ? ''
                            : flavorOpt.name
                        )
                      }
                    />
                  ))}
                </div>
              </div>
            )}

            {/* Section 3: Cake Shape */}
            {!isLoadingOptions && optionsData.shapes.length > 0 && (
              <div className='space-y-4'>
                <h4 className="font-['Epilogue'] font-bold text-[#0D141C] text-lg md:text-2xl flex justify-between">
                  <span>Cake Shape</span>
                  <span className='text-xs md:text-base font-normal text-gray-400'>
                    Optional
                  </span>
                </h4>
                <div
                  role='radiogroup'
                  aria-label='Cake shape'
                  className='grid grid-cols-2 md:grid-cols-3 gap-3'
                >
                  {optionsData.shapes.map((shapeOpt) => (
                    <OptionBox
                      key={shapeOpt._id || shapeOpt.name}
                      role='radio'
                      label={shapeOpt.name}
                      price={shapeOpt.price}
                      selected={selectedShape === shapeOpt.name}
                      onClick={() =>
                        // Tap again to deselect (optional field)
                        setSelectedShape(
                          selectedShape === shapeOpt.name ? '' : shapeOpt.name
                        )
                      }
                    />
                  ))}
                </div>
              </div>
            )}

            {/* Section 4: Decorations */}
            {!isLoadingOptions && optionsData.decorations.length > 0 && (
              <div className='space-y-4'>
                <h4 className="font-['Epilogue'] font-bold text-[#0D141C] text-lg md:text-2xl flex justify-between">
                  <span>Decorations</span>
                  <span className='text-xs md:text-base font-normal text-gray-400'>
                    Optional
                  </span>
                </h4>
                <div className='grid grid-cols-2 md:grid-cols-3 gap-3'>
                  {optionsData.decorations.map((decorationOpt) => (
                    <OptionBox
                      key={decorationOpt._id || decorationOpt.name}
                      role='checkbox'
                      showTick
                      label={decorationOpt.name}
                      price={decorationOpt.price}
                      selected={selectedDecorations.includes(
                        decorationOpt.name
                      )}
                      onClick={() => toggleDecoration(decorationOpt.name)}
                    />
                  ))}
                </div>
              </div>
            )}

            {/* Additional Info */}
            <div className='space-y-4 pt-4 border-t border-gray-200'>
              <div className='space-y-2'>
                <label className="block font-['Epilogue'] font-bold text-[#0D141C] text-base md:text-xl">
                  Cake Text
                </label>
                <input
                  type='text'
                  placeholder='Happy Birthday John!'
                  value={cakeText}
                  onChange={(e) => setCakeText(e.target.value)}
                  className='w-full p-4 rounded-xl bg-white border border-gray-200 text-base! md:text-2xl! focus:outline-none focus:ring-2 focus:ring-[#923a3a]/20'
                />
              </div>
              <div className='space-y-2'>
                <label className="block font-['Epilogue'] font-bold text-[#0D141C] text-base md:text-xl">
                  Additional Requests
                </label>
                <textarea
                  rows={3}
                  placeholder='e.g., less sugar, specific color palette...'
                  value={additionalRequests}
                  onChange={(e) => setAdditionalRequests(e.target.value)}
                  className='w-full p-4 rounded-xl bg-white border border-gray-200 text-base! md:text-2xl! focus:outline-none focus:ring-2 focus:ring-[#923a3a]/20 resize-none'
                />
                <p className="font-['Epilogue'] text-xs md:text-base text-gray-500">
                  Note: we don&apos;t create figures, humans, animals, super
                  heros etc.
                </p>
              </div>
            </div>
          </div>

          {/* Sticky Footer CTA */}
          <div className='absolute bottom-0 left-0 right-0 bg-white border-t border-gray-200 p-4 shadow-[0_-4px_10px_rgba(0,0,0,0.05)] pb-[calc(1rem+env(safe-area-inset-bottom))]'>
            <div className='flex items-stretch gap-3'>
              <button
                onClick={() => setIsUserDetailsOpen(true)}
                disabled={!isFormValid}
                className={`flex-1 flex flex-col items-center justify-center py-3 rounded-2xl border border-[#923a3a] transition-all ${
                  isFormValid
                    ? 'bg-[#fdfcfb] text-[#923a3a] active:scale-[0.98]'
                    : 'bg-gray-100 border-gray-200 text-gray-400 cursor-not-allowed'
                }`}
              >
                <span className="font-['Epilogue'] font-bold flex items-center gap-2 text-base md:text-2xl">
                  <StarOutlined /> Visualise
                </span>
              </button>

              <button
                onClick={handleOrder}
                disabled={!isFormValid}
                className={`flex-2 flex items-center justify-between px-5 py-3 rounded-2xl transition-transform shadow-md ${
                  isFormValid
                    ? 'bg-[linear-gradient(135deg,#923a3a_0%,#6d2020_100%)] text-white! active:scale-[0.98]'
                    : 'bg-gray-200 text-gray-400 cursor-not-allowed shadow-none'
                }`}
              >
                <div className='flex flex-col items-start'>
                  <span className='text-xs md:text-base opacity-80 uppercase tracking-wider font-semibold'>
                    Total
                  </span>
                  <span className="font-['Epilogue'] font-bold text-lg md:text-2xl">
                    ₹{totalPrice}
                  </span>
                </div>
                <div className="flex items-center font-['Epilogue'] font-bold text-base md:text-2xl">
                  Order on
                  <Image
                    src='/zz-logo.png'
                    alt='Zam Zam Logo'
                    width={60}
                    height={60}
                    className='object-contain rounded md:w-20 md:h-20'
                  />
                </div>
              </button>
            </div>
          </div>
        </div>
      </div>

      <CakeUserDetailsModal
        isOpen={isUserDetailsOpen}
        onClose={() => setIsUserDetailsOpen(false)}
        onConfirm={(details) => {
          setUserDetails(details);
          setIsUserDetailsOpen(false);
          setIsVisualiserOpen(true);
        }}
      />

      <CakeVisualiserModal
        userDetails={userDetails}
        isOpen={isVisualiserOpen}
        onClose={() => setIsVisualiserOpen(false)}
        cakeName={cake.name}
        shape={selectedShape}
        flavor={selectedFlavor}
        decorations={selectedDecorations}
        additionalRequests={additionalRequests}
        cakeText={cakeText}
        baseImageUrl={imageUrl}
        basePrice={basePrice}
        shapePrice={shapePrice}
        flavorPrice={flavorPrice}
        decorationsPrice={decorationsPrice}
        totalPrice={totalPrice}
      />
    </>
  );
}
