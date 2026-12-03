// ... (Keep all imports and previous code exactly the same until the SELLER PROMO block) ...

            {/* SELLER PROMO */}
            {userProfile?.role === 'buyer' && (
              <div className="relative w-full overflow-hidden rounded-[2rem] bg-card border border-border shadow-sm">
                <div className="absolute top-[-20%] right-[-10%] h-[300px] w-[300px] rounded-full bg-primary/10 blur-[80px] pointer-events-none" />
                <div className="relative z-10 flex flex-col sm:flex-row items-center justify-between p-6 sm:p-8 gap-6">
                  <div className="flex-1 text-center sm:text-left">
                    <h2 className="text-2xl font-black text-foreground mb-2 tracking-tight flex items-center justify-center sm:justify-start gap-2">
                       <Sparkles className="h-5 w-5 text-primary" /> Start selling on PrimeMart
                    </h2>
                    <p className="text-sm text-muted-foreground max-w-md mx-auto sm:mx-0 mb-4">
                      Get your own premium storefront, custom link, and WhatsApp checkout. 
                      Plans start from <strong>20 listings (₦5,000 promo)</strong> up to <strong>100 listings</strong>.
                    </p>
                  </div>
                  <div className="shrink-0 text-center sm:text-right">
                    <p className="text-sm font-bold text-muted-foreground line-through mb-1">₦9,000</p>
                    <p className="text-3xl font-black text-primary mb-3">₦5,000 <span className="text-sm text-muted-foreground font-medium">/ year</span></p>
                    <Link href="/seller/paywall" className="rounded-xl bg-primary px-6 py-3 text-sm font-bold text-primary-foreground hover:bg-primary/90 transition-all flex items-center gap-2 shadow-sm">
                      View Plans <ArrowRight className="h-4 w-4" />
                    </Link>
                  </div>
                </div>
              </div>
            )}

// ... (Keep the rest of the file exactly the same) ...