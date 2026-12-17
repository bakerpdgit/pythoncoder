RATE = 0.05
savings = float(input("How much do you save? "))
years = int(input("For how many years? "))
# start
growth = (1 + RATE) ** years
savings = savings * growth
savings = round(savings, 2)
growth = (1 + RATE) * years #distractor
# end
print("You will have £" + str(savings))
