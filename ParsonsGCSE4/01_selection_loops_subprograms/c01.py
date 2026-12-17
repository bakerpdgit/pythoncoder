# Café receipt
# Constants and menu
VAT_RATE = 0.2
items = ["Tea", "Coffee", "Toastie", "Cake"]
prices = [1.80, 2.40, 4.50, 2.95]
# Main program
subtotal = 0
print("{:<10}{:>4}{:>8}{:>10}".format("Item", "Qty", "Cost", "Subtotal"))
# start
for index in range(len(items)):
    quantity = int(input("How many " + items[index] + "? "))
    if quantity > 0:
        cost = quantity * prices[index]
        subtotal = subtotal + cost
        print("{:<10}{:>4}{:>8.2f}{:>10.2f}".format(items[index], quantity, cost, subtotal))
    if quantity >= 0: #distractor
        subtotal = cost #distractor
# end
# Add VAT and print the totals
# start
vat = subtotal * VAT_RATE
print("{:<22}{:>10.2f}".format("VAT", vat))
print("{:<22}{:>10.2f}".format("Total", subtotal + vat))
vat = VAT_RATE / subtotal #distractor
# end
