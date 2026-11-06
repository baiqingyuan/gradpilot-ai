import * as React from 'react';
import { cva, type VariantProps } from 'class-variance-authority';
import { clsx, type ClassValue } from 'clsx';
import { twMerge } from 'tailwind-merge';
const buttonVariants = cva('inline-flex items-center justify-center rounded-lg px-4 py-2 text-sm font-medium focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 disabled:opacity-50', { variants: { variant: { default:'bg-[#145a46] text-white', outline:'border border-[#d9e6df] bg-white text-[#285e4d]' } }, defaultVariants:{variant:'default'} });
export function cn(...inputs:ClassValue[]) { return twMerge(clsx(inputs)); }
export interface ButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement>, VariantProps<typeof buttonVariants> {}
export const Button=React.forwardRef<HTMLButtonElement,ButtonProps>(({className,variant,...props},ref)=><button ref={ref} className={cn(buttonVariants({variant,className}))} {...props}/>);
Button.displayName='Button';
