VAT_RATE = 0.2
price = float(input("Price before VAT: "))
# start
vat = price * VAT_RATE
total = price + vat
total = round(total, 2)
total = price * VAT_RATE #distractor
# end
print("Total to pay: £" + str(total))
