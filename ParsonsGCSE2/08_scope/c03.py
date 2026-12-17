VAT_RATE = 0.2
# start
def withVat(price):
    vat = price * VAT_RATE
    return (price + vat)
# end
price = float(input("Price: "))
# start
print("With VAT: {:.2f}".format(withVat(price)))
print("VAT: {:.2f}".format(vat)) #distractor
# end
