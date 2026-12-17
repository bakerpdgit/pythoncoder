entry = input("Enter a whole number: ")
while not entry.isdigit():
    print("Whoops - digits only, try again")
    entry = input("Enter a whole number: ")
square = int(entry) ** 2
print("The square is " + str(square))
while entry.isdigit(): #distractor
