# LIBRARY IMPORTS
import math

# CONSTANTS
VAT_RATE = 0.2

# GLOBAL VARIABLES
price = 0.0
priceWithVat = 0.0

# SUBPROGRAMS

def addVat(pPrice):
    # local variables
    result = 0.0

    result = pPrice + pPrice * VAT_RATE
    return result

# MAIN PROGRAM

# input
price = float(input("Enter a price: "))

# processing
priceWithVat = addVat(price)

# output, rounded up to the next whole pound
print("With VAT that is about {}".format(math.ceil(priceWithVat)))
